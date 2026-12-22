const synth=window.speechSynthesis;
let run=0,current=null,lines=[],pointer=0,mode='idle',timer;
const $=id=>document.getElementById(id);
function status(text=''){
  if($('say'))$('say').innerHTML='<span aria-hidden="true">'+(mode==='reading'?'Ⅱ':'▶')+'</span> '+({reading:'暂停',paused:'继续跟读',idle:'播放跟读'}[mode]);
  if($('audioStatus'))$('audioStatus').textContent=text;
  document.querySelectorAll('.sentence').forEach((el,i)=>el.classList.toggle('active',i===pointer&&mode==='reading'));
}
export function stop(){
  run++;
  clearTimeout(timer);
  if(current)synth?.cancel();
  current=null;
  mode='idle';
  status();
}
function play(text,rate,next){
  const id=run;
  function failed(){
    if(id!==run)return;
    stop();
    const msg='暂时无法播放。请检查设备音量和英文语音，也可以先自己朗读。';
    status(msg);
    if($('wordAudio'))$('wordAudio').textContent=msg;
    if($('listAudio'))$('listAudio').textContent=msg;
  }
  if(!synth||!window.SpeechSynthesisUtterance)return failed();
  try{
    const u=current=new SpeechSynthesisUtterance(text);
    u.lang='en-GB';u.rate=rate;
    const voices=synth.getVoices().filter(v=>v.lang.toLowerCase().startsWith('en'));
    const voice=voices.find(v=>v.localService&&v.lang==='en-GB')||voices.find(v=>v.localService)||voices[0];
    if(voice){u.voice=voice;u.lang=voice.lang;}
    u.onend=()=>{
      if(id!==run||u!==current)return;
      clearTimeout(timer);current=null;
      if(next)timer=setTimeout(next,430);
    };
    u.onerror=()=>{if(current===u)failed();};
    timer=setTimeout(failed,35000);
    synth.speak(u);
  }catch{failed();}
}
export function pronounce(text){
  stop();play(text,.82);
}
function sentence(){
  if(pointer>=lines.length){stop();status('读完了，再试着自己读一遍。');return;}
  status('第 '+(pointer+1)+' / '+lines.length+' 句');
  play(lines[pointer],Number($('speed').value),()=>{pointer++;sentence();});
}
// Restart the current sentence on resume: iOS may lose its native pause queue.
export function toggle(sentences,first=false){
  if(!first&&mode==='reading'){stop();mode='paused';status('已暂停，继续时从本句开头读。');return;}
  const resume=!first&&mode==='paused';
  stop();lines=sentences;
  if(!resume)pointer=0;
  mode='reading';sentence();
}
export function rateChanged(){
  if(mode==='reading'){stop();mode='reading';sentence();}
}
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
