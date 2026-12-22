"""Export only validated clips. No API calls and no keys; rerun after recording."""
import argparse
from difflib import SequenceMatcher
import json
from pathlib import Path
import re
import subprocess
from record_ark import plan, source, PUBLIC, reusable, published, fingerprint

AUDIO = PUBLIC/'audio'
def duration(path):
    return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',path]))

def pauses(path):
    log=subprocess.run(['ffmpeg','-hide_banner','-i',path,'-af','silencedetect=n=-40dB:d=0.1','-f','null','-'],
                        check=True,capture_output=True,text=True).stderr
    return [(float(t)-float(d),float(t)) for t,d in re.findall(r'silence_end: ([\d.]+) \| silence_duration: ([\d.]+)',log)]

def tokens(s):
    return re.findall('[a-z]+',s.lower().replace('’',"'").replace("'",""))

def align(wav, lines):
    data=json.loads((wav.with_suffix('')/'transcript.json').read_text())
    if not data['capabilities'].get('word_timestamps'): raise ValueError('Need word timestamps')
    timed=[(token,w['start'],w['end']) for w in data['words'] for token in tokens(w['text'])]
    expected=tokens(' '.join(lines))
    heard=[item[0] for item in timed]
    matched={}
    for op,a,b,c,d in SequenceMatcher(None,expected,heard,autojunk=False).get_opcodes():
        if op=='equal':
            matched.update(zip(range(a,b),range(c,d)))
        else:
            print(wav.stem,'CHECK',op,expected[a:b],'vs',heard[c:d])
            if op=='replace' and b-a==d-c:
                matched.update(zip(range(a,b),range(c,d)))
    quiet=pauses(wav)
    total=duration(wav)
    if '-words-' in wav.name:
        spaces=[round((lo+hi)/2,3) for lo,hi in quiet if hi-lo>.65 and lo>.15 and hi<total-.15]
        if len(spaces)==len(lines)-1:
            return [0.,*spaces,round(total,3)],quiet,heard==expected
    cuts=[0.]
    boundary=0
    for line in lines[:-1]:
        boundary+=len(tokens(line))
        left=max(idx for idx in matched if idx<boundary)
        right=min(idx for idx in matched if idx>=boundary)
        end=timed[matched[left]][2]
        start=timed[matched[right]][1]
        middle=(start+end)/2+.16
        candidates=[(lo,hi) for lo,hi in quiet if end-.38 < (lo+hi)/2 < start+1.1 and lo>cuts[-1]+.16]
        if not candidates: raise ValueError(f'No silence after {line!r}, check timestamps')
        lo,hi=min(candidates,key=lambda ab:abs(sum(ab)/2-middle)-.64*(ab[1]-ab[0]))
        cuts.append(round((lo+hi)/2,3))
    cuts.append(round(total,3))
    return cuts,quiet,heard==expected

def mp3(wav,name,start,end):
    path=AUDIO/name
    path.parent.mkdir(exist_ok=True,parents=True)
    temp=path.with_suffix('.part.mp3')
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-ss',str(start),'-t',str(end-start),
        '-i',wav,'-af','loudnorm=I=-18:TP=-2:LRA=7','-ar','44100','-ac','1','-b:a','112k','-map_metadata','-1',temp],check=True)
    if abs(duration(temp)-(end-start))>.15:raise ValueError('MP3 length mismatch')
    temp.replace(path)
    return {'file':name}

def segment(cuts,quiet,i):
    lo,hi=cuts[i:i+2]
    for start,end in quiet:
        if start-.001<=lo<=end:lo=max(lo,end-.145)
        if start<=hi<=end+.001:hi=min(hi,start+.19)
    if hi-lo<.23:raise ValueError('Clip too short')
    return lo,hi

def export(args):
    lessons=json.loads((PUBLIC/'lessons.json').read_text())
    old=published()
    index={'stories':{},'words':{},'examples':{},'sources':{}}
    pending=[]
    for i,kind,lines,keys in plan():
        wav=source(i,kind,lines)
        index['sources'][f'{i}-{kind}']=fingerprint(wav,keys)
        if not args.rebuild and reusable(old,wav,keys,i,kind):
            print(wav.stem,'already exported')
            group='examples' if kind=='story' else 'words'
            if kind=='story':index['stories'][str(i-1)]=old['stories'][str(i-1)]
            for k in keys:index[group][k]=old[group][k]
            continue
        meta=wav.with_suffix('')/'transcript.json'
        if not meta.exists():
            pending.append(wav.stem)
            continue
        cuts,quiet,exact=align(wav,lines)
        print(wav.stem,'OK' if exact else 'REVIEW',cuts)
        if not exact and wav.stem not in args.reviewed:
            pending.append(wav.stem)
            continue
        if args.dry_run:continue
        if kind=='story':
            story=mp3(wav,f'stories/{i:02}.mp3',0,cuts[-1])
            index['stories'][str(i-1)]=dict(**story,cuts=cuts[:-1])
            for j,line in enumerate(lessons[i-1]['lines']):
                ids=re.findall(r'\[([\w-]+)\]',line)
                if ids:
                    clip=mp3(wav,f'examples/{i:02}-{j+1:02}.mp3',*segment(cuts,quiet,j))
                    for k in ids:index['examples'][k]=clip
        else:
            for j,k in enumerate(keys):
                index['words'][k]=mp3(wav,f'words/{k}.mp3',*segment(cuts,quiet,j))
    if pending:raise SystemExit('Not published. Check: '+', '.join(pending))
    if not args.dry_run:
        temp=AUDIO/'index.tmp'
        temp.write_text(json.dumps(index,indent=2)+'\n')
        temp.replace(AUDIO/'index.json')
        print({k:len(v) for k,v in index.items()})

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--dry-run',action='store_true')
    parser.add_argument('--rebuild',action='store_true',help='Re-encode local recordings without API requests.')
    parser.add_argument('--reviewed',action='append',default=[],help='Manually checked recording stem with an ASR discrepancy.')
    export(parser.parse_args())
