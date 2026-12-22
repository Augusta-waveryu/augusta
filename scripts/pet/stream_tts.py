"""Optional single-direction Seed TTS provider. No secrets in browser code."""
import base64
import json
import os
from pathlib import Path
import subprocess
from urllib.parse import quote,urlsplit
from urllib.request import Request
import uuid
import wave

from ark_speech import opener

DEFAULT='https://voice.cn-beijing.volces.com/api/v3/text-to-speech/{voice_id}/streaming'

def params(text):
    voice=os.environ['SEED_TTS_VOICE']
    endpoint=os.getenv('SEED_TTS_ENDPOINT',DEFAULT).replace('{voice_id}',quote(voice,safe=''))
    url=urlsplit(endpoint)
    if url.scheme!='https' or url.hostname not in ('voice.cn-beijing.volces.com','openspeech.bytedance.com'):
        raise ValueError('Use an official HTTPS Seed TTS endpoint.')
    headers={'Content-Type':'application/json','X-Api-Key':os.environ['SEED_TTS_API_KEY']}
    if url.hostname=='openspeech.bytedance.com':
        headers.update({'X-Api-Resource-Id':os.getenv('SEED_TTS_RESOURCE_ID','seed-tts-2.0'),
                        'X-Api-Request-Id':str(uuid.uuid4())})
        body={'user':{'uid':'pet-reading'},'req_params':{'text':text,'speaker':voice,
              'audio_params':{'format':'mp3','sample_rate':24000,'speech_rate':-10},
              'additions':json.dumps({'explicit_language':'en'})}}
    else:
        headers['X-Request-Id']=str(uuid.uuid4())
        body={'text':text,'model_id':'doubao-seed-tts-3.0','language_code':os.getenv('SEED_TTS_LANGUAGE','en'),
              'output_format':{'format':'mp3','sample_rate':24000,'bit_rate':160000},
              'voice_settings':{'speed':.9}}
    return Request(endpoint,data=json.dumps(body).encode(),headers=headers)

def parse(stream):
    audio=bytearray()
    complete=False
    for line in stream:
        line=line.strip()
        if not line or line.startswith((b'event:',b':')):continue
        event=json.loads(line.removeprefix(b'data:').strip())
        if event.get('event')=='audio':
            audio.extend(base64.b64decode(event['audio'],validate=True))
        elif event.get('event')=='final':
            complete=event.get('reason')=='TTS_STREAM_FINAL_REASON_CLOSED'
            break
        elif event.get('code')==20000000:
            complete=True
            break
        elif event.get('code')==0:
            audio.extend(base64.b64decode(event.get('data',''),validate=True))
            complete=True
        elif event.get('event') not in ('ready','alignment'):
            raise ValueError('Seed TTS error')
    if not complete or not audio:raise ValueError('Missing audio or end event')
    return audio

def generate(lines,kind,output):
    if output.exists():return
    clips=[]
    for i,text in enumerate(lines if kind=='words' else [' '.join(lines)]):
        path=output.with_suffix(f'.{i}.mp3')
        if not path.exists():
            with opener.open(params(text),timeout=180) as response:
                chunk=parse(response)
            partial=path.with_suffix('.part')
            partial.write_bytes(chunk)
            partial.replace(path)
        clips.append(path)
    temp=output.with_suffix('.part')
    env={'PATH':os.environ['PATH']}
    with wave.open(str(temp),'wb') as wav:
        wav.setparams((1,2,24000,0,'NONE','not compressed'))
        for part in clips:
            raw=subprocess.check_output(['ffmpeg','-loglevel','error','-i',part,'-ar','24000','-ac','1','-f','s16le','-'],env=env)
            if not raw:raise ValueError('Empty audio')
            wav.writeframes(raw+b'\0'*(24000 if kind=='words' else 0))
    temp.replace(output)
