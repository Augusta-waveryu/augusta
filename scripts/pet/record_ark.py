"""Cache one complete story and one six-item word list per day outside the site."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

SITE = Path(__file__).resolve().parents[2]
PUBLIC = SITE/'public'/'pet'
CACHE = SITE.parent/'音频验收'/'recordings'
if os.getenv('PET_PROVIDER')=='stream':
    CACHE=CACHE/('stream-'+hashlib.sha256(os.environ['SEED_TTS_VOICE'].encode()).hexdigest()[:12])
def plan():
    lessons = json.loads((PUBLIC/'lessons.json').read_text())
    vocab = {r[0]:r[1] for r in json.loads((PUBLIC/'words.json').read_text())}
    for i,lesson in enumerate(lessons,1):
        keys = []
        def word(m):
            k=m[1]
            keys.append(k)
            return vocab[k]
        sentences=[re.sub(r'\[([\w-]+)\]',word,line) for line in lesson['lines']]
        yield (i, 'story', sentences, keys)
        yield (i, 'words', [vocab[k] for k in keys], keys)

def source(i,kind,lines):
    version=hashlib.sha256(json.dumps(lines).encode()).hexdigest()[:10]
    if 'islander' in lines:version+='-silent-s'
    return CACHE/f'{i:02}-{kind}-{version}.wav'

def published():
    file=PUBLIC/'audio/index.json'
    return json.loads(file.read_text()) if file.exists() else {}

def fingerprint(wav,keys):
    # Include provider, text, word IDs and day, never any API key.
    return hashlib.sha256(json.dumps([CACHE.name,wav.stem,keys]).encode()).hexdigest()[:16]

def reusable(index,wav,keys,i,kind):
    if index.get('sources',{}).get(f'{i}-{kind}')!=fingerprint(wav,keys):return False
    try:
        tracks=([index['stories'][str(i-1)]]+[index['examples'][key] for key in keys]
                if kind=='story' else [index['words'][key] for key in keys])
        return all((PUBLIC/'audio'/t['file']).stat().st_size>1024 for t in tracks)
    except (OSError,KeyError):
        return False

def run(args):
    if os.getenv("PET_PROVIDER","ark") not in ("ark","stream"): raise SystemExit("Unknown provider")
    CACHE.mkdir(exist_ok=True,parents=True)
    index=published()
    for i,kind,lines,keys in plan():
        if args.day and i!=args.day or args.kind and kind!=args.kind: continue
        wav = source(i,kind,lines)
        if reusable(index,wav,keys,i,kind):
            print(wav.stem,'already exported')
            continue
        dest = wav.with_suffix('')
        print(wav.name, 'cached' if wav.exists() else 'pending', flush=True)
        if args.dry_run: continue
        if not wav.exists():
            if os.getenv('PET_PROVIDER')=='stream':
                from stream_tts import generate
                generate(lines,kind,wav)
            else:
                subprocess.run([sys.executable,'-I',Path(__file__).with_name('ark_speech.py'),kind,wav],
                check=True,input=json.dumps(lines).encode())
        transcript=dest/'transcript.json'
        if not transcript.exists():
            env={k:v for k,v in os.environ.items() if k not in ('ARK_ENV_FILE','ARK_API_KEY','SEED_TTS_API_KEY')}
            subprocess.run([Path.home()/'local-ai/bin/local-ai','transcribe',wav,'--mode','precise',
                '--language','en','--output-dir',dest],check=True,env=env,stdout=subprocess.DEVNULL)
        result=json.loads(transcript.read_text())
        assert result['capabilities']['word_timestamps']
        print(result['text'],flush=True)
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--dry-run',action='store_true')
    parser.add_argument('--day',type=int)
    parser.add_argument('--kind',choices=['story','words'])
    run(parser.parse_args())
