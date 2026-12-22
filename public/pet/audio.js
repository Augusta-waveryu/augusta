// One reusable element. Start playback inside the tap handler, including on iPad.
const media = document.createElement('audio');
media.preload = 'none';
media.setAttribute('playsinline','');
const synth = window.speechSynthesis;
const $ = id => document.getElementById(id);
let tracks={},lessons=[],mode='idle',pointer=0,generation=0,timer;
let task=null,utterance=null;

export function setAudio(index,stories){
  tracks=index||{};
  lessons=stories;
}
function status(text=''){
  const reading=mode==='reading';
  if($('say'))$('say').innerHTML='<span aria-hidden="true">'+(reading?'Ⅱ':'▶')+'</span> '+
    ({reading:'暂停',paused:'继续跟读',idle:'播放跟读'}[mode]);
  if($('audioStatus'))$('audioStatus').textContent=text;
  const sentences=document.querySelectorAll('.sentence');
  sentences.forEach((el,i)=>el.classList.toggle('active',i===pointer&&reading));
  if(reading&&sentences[pointer]){
    const line=sentences[pointer],rect=line.getBoundingClientRect();
    const toolbar=document.querySelector('.tools');
    if(rect.top<toolbar.offsetHeight+12||rect.bottom>window.innerHeight-20){
      line.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    }
  }
}
function progress(){
  const story=task?.story;
  if(!story)return;
  const cuts=task.native?null:task.clip?.cuts;
  if(cuts?.length){
    pointer=0;
    while(pointer+1<story.length && media.currentTime>=cuts[pointer+1])pointer++;
  }
  const part=(cuts?.length||task.native)?'第 '+(pointer+1)+' / '+story.length+' 句':'正在跟读';
  const label=part+(task.native?' · 设备语音':'');
  if($('audioStatus')?.textContent!==label)status(label);
}
function clear(){
  generation++;
  clearTimeout(timer);
  media.onended=media.onerror=media.ontimeupdate=media.onplaying=null;
  media.pause();
  if(utterance){
    utterance.onend=utterance.onerror=null;
    utterance=null;
    synth?.cancel();
  }
}
export function stop(){
  clear();mode='idle';task=null;pointer=0;
  status();
  if($('wordAudio'))$('wordAudio').textContent='';
}
function complete(){
  const {story,index,word}=task;
  stop();
  document.dispatchEvent(new CustomEvent('pet-heard',{detail:{index,word}}));
  if(story)status('读完了，再试着自己读一遍。');
}
function failed(){
  stop();
  const msg='暂时无法播放。请检查音量和英文语音。';
  status(msg);
  if($('wordAudio'))$('wordAudio').textContent=msg;
}
function speed(){return Number($('speed')?.value||1);}
function native(){
  const id=generation;
  if(!synth||!window.SpeechSynthesisUtterance)return failed();
  if(task.story)progress();
  else if($('wordAudio'))$('wordAudio').textContent='使用设备语音';
  try{
    const u=utterance=new SpeechSynthesisUtterance(task.story?.[pointer]??task.text);
    u.lang='en-GB';
    u.rate=task.story?speed():.82;
    const choices=synth.getVoices().filter(v=>v.lang.toLowerCase().startsWith('en'));
    const voice=choices.find(v=>v.localService&&v.lang==='en-GB')||choices.find(v=>v.localService)||choices[0];
    if(voice){u.voice=voice;u.lang=voice.lang;}
    u.onend=()=>{
      if(id!==generation||u!==utterance)return;
      clearTimeout(timer);utterance=null;
      if(!task.story||++pointer>=task.story.length)return complete();
      timer=setTimeout(native,430);
    };
    u.onerror=()=>{if(utterance===u)failed();};
    timer=setTimeout(failed,35000);
    synth.speak(u);
  }catch{failed();}
}
function play(resume=false){
  const id=generation;
  if(task.story)mode='reading';
  if(task.native)return native();
  function fallback(){
    if(id!==generation)return;
    clear();task.native=true;
    native();
  }
  function watch(){clearTimeout(timer);timer=setTimeout(fallback,12000);}
  try{
    if(!resume)media.src=new URL('audio/'+task.clip.file,import.meta.url).href;
    if(task.story)progress();
    media.onended=()=>{if(id===generation)complete();};
    media.onerror=fallback;
    media.ontimeupdate=media.onplaying=()=>{
      if(id!==generation||media.paused)return;
      watch();progress();
    };
    media.defaultPlaybackRate=media.playbackRate=speed();
    media.preservesPitch=true;
    watch();
    media.play()?.catch(fallback);
  }catch{fallback();}
}
export function toggle(index,first=false){
  if(!first&&mode==='reading'){
    clear();mode='paused';
    status(task.native?'已暂停，继续时从本句开头读。':'已暂停');
    return;
  }
  if(!first&&mode==='paused')return play(true);
  stop();
  const clip=tracks.stories?.[index];
  task={index,story:lessons[index].sentences,clip,native:!clip?.file};
  play();
}
export function pronounce(word,example=false){
  stop();
  const clip=(example?tracks.examples:tracks.words)?.[word.id];
  task={word:example?null:word.id,text:example?word.example:word.en,clip,native:!clip?.file};
  play();
}
export function rateChanged(){
  if(!task)return;
  if(!task.native)media.defaultPlaybackRate=media.playbackRate=speed();
  else if(mode==='reading'){clear();native();}
}
window.addEventListener('pagehide',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
