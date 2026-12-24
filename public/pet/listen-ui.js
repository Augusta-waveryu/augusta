import {pools,rotation,session} from './listening.js';
import {listeningPlayer} from './audio.js?v=listen1';
import {stamp} from './illustrations.js';

const id=name=>document.getElementById(name);
const dialog=id('listenPanel'),speed=id('listenSpeed'),play=id('listenPlay');
let current,lessons,words,library,cards=false,owner;
const player=listeningPlayer({
 speed:()=>Number(speed.value),word:key=>words.get(key).en,
 done:()=>current?.done(),failed:()=>current?.failed(),fallback:()=>current?.fallback()
});

function draw({item,playing,phase,notice,previous}){
 const lesson=cards?null:lessons[item],word=cards?words.get(item):null;
 dialog.dataset.phase=phase;
 dialog.dataset.playing=String(playing);
 id('listenArt').innerHTML=cards?'':stamp(item,lesson);
 id('listenTitle').textContent=cards?word.en:lesson.title;
 id('listenSub').textContent=cards?(phase==='meaning'?word.zh:''):lesson.titleZh;
 const label=phase==='retry'?'暂时播不了':cards?{first:'第 1 遍',gap:'等 2 秒，再听一次',second:'第 2 遍',meaning:'看释义 · 5 秒'}[phase]:'故事循环';
 id('listenStep').textContent=[label,notice].filter(Boolean).join(' · ');
 play.querySelector('span').textContent=playing?'暂停':'播放';
 play.querySelector('path').setAttribute('d',playing?'M7 5v14M17 5v14':'M6 4l13 8-13 8z');
 id('listenPrev').disabled=!previous;
}
function mode(isCards){
 const resume=dialog.dataset.playing==='true';
 current?.close();
 cards=isCards;
 dialog.dataset.cards=String(cards);
 id('listenStories').setAttribute('aria-pressed',String(!cards));
 id('listenCards').setAttribute('aria-pressed',String(cards));
 id('listenPrev').textContent=cards?'上一张':'上一篇';
 id('listenNext').textContent=cards?'下一张':'下一篇';
 const deck=cards?rotation(library.cards):rotation(library.stories,library.first);
 current=session(deck,cards,player,draw);
 if(resume)current.toggle();else current.show();
}
export function openListening(state,catalog,vocab,today,reader){
 owner=reader;lessons=catalog;words=vocab;
 library=pools(state,lessons,today);
 const empty=!library.stories.length;
 id('listenEmpty').hidden=!empty;
 id('listenBody').hidden=empty;
 if(!empty){
  speed.value=String(state.rate||1);
  id('listenStories').textContent='故事 · '+library.stories.length+' 篇';
  id('listenCards').textContent='单词卡 · '+library.cards.length+' 张';
  mode(false);
 }
 dialog.showModal();
 dialog.scrollTop=0;
}
function release(){
 current?.close();current=null;owner=null;
 dialog.dataset.playing='false';
}
export function checkListener(reader){
 if(dialog.open&&reader!==owner){release();dialog.close();}
}
id('listenExit').onclick=()=>{release();dialog.close();};
dialog.onclose=()=>{if(!dialog.open)release();};
dialog.oncancel=release;
id('listenStories').onclick=()=>{if(cards)mode(false);};
id('listenCards').onclick=()=>{if(!cards)mode(true);};
play.onclick=()=>current.toggle();
id('listenPrev').onclick=()=>current.move(-1);
id('listenNext').onclick=()=>current.move(1);
speed.onchange=()=>player.rateChanged();
document.addEventListener('visibilitychange',()=>{if(document.hidden)current?.pause();});
window.addEventListener('pagehide',()=>current?.pause());
