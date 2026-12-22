"""One Ark Seed-Audio request per script. No automatic retries or saved secrets."""
import json
import os
from pathlib import Path
import re
import sys
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

ENDPOINT = 'https://ark.cn-beijing.volces.com/api/v3/contents/generations'
MODEL = 'doubao-seed-audio-1-5-261128'

class RejectRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None

opener = build_opener(RejectRedirect)
def key():
    if os.getenv('ARK_API_KEY'):
        return os.environ['ARK_API_KEY']
    with Path(os.environ['ARK_ENV_FILE']).expanduser().open() as f:
        for line in f:
            m = re.match(r'^\s*(?:export\s+)?ARK_API_KEY\s*=\s*([^\s#]+)', line)
            if m:
                return m[1].strip('"\'')
    raise SystemExit('Missing ARK_API_KEY')

def generate(lines, kind, output):
    if output.exists():
        print('Using cached recording', output.name)
        return
    guide = ('为小学生的 PET 英语晨读制作纯人声录音。单人，自然温暖的标准英式英语女教师声线。'
             '声音干净、清楚，轻松亲切，发音准确。严格逐字朗读下方引号内的英文，保持台词顺序，'
             '不读提示，不读标点，不加中文、解释、编号、背景音乐或环境音，不添加任何额外的词。')
    if kind=='words':
        guide += '这是六条独立的英文词汇示范。每条只读一次，清楚慢读，每条之间静默一秒半，短语内部连贯。'
    else:
        guide += '像在给孩子读一个有趣的故事，每分钟约120词，句间停顿半秒。'
    if 'islander' in lines:
        guide += '注意 islander 读 /ˈaɪləndə/，其中 s 不发音。'
    prompt = guide+'\n'+'\n\n'.join('“'+line+'”' for line in lines)
    body = {'model':MODEL,'content':[{'type':'text','text':prompt}],
            'output_format':'wav','audio_config':{'sample_rate':44100}}
    request=Request(ENDPOINT,data=json.dumps(body,ensure_ascii=False).encode(),
                    headers={'Content-Type':'application/json','Authorization':'Bearer '+key()})
    print('Generating',output.name, flush=True)
    with opener.open(request,timeout=600) as r:
        response=json.load(r)
    audio=response['content']['audios'][0]
    url=audio['url']
    parts=urlsplit(url)
    if parts.scheme!='https' or not (parts.hostname or '').endswith(('.volces.com','.volcengine.com','.volccdn.com')):
        raise SystemExit('Unexpected media host')
    with opener.open(url,timeout=150) as r:
        raw=r.read(80*1024*1024)
    if raw[:4]!=b'RIFF' or raw[8:12]!=b'WAVE' or len(raw)<4096:
        raise SystemExit('Invalid WAV')
    temp=output.with_suffix('.part')
    temp.write_bytes(raw)
    temp.replace(output)
    print('WAV saved',len(raw),'bytes; metadata fields',list(audio.keys()))

if __name__=='__main__':
    try:
        generate(json.load(sys.stdin),sys.argv[1],Path(sys.argv[2]))
    except HTTPError as e:
        try:
            code=str(json.load(e).get('error',{}).get('code',''))
        except Exception:
            code=''
        sys.exit(f'HTTP {e.code} '+(code if re.fullmatch('[A-Za-z0-9_.-]{1,80}',code) else '')+'; no retries.')
    except Exception as e:
        sys.exit(type(e).__name__+'; generation stopped without retry.')
