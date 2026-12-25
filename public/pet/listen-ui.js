import {ipa,seconds} from './reference.js';
import {pools,rotation,session} from './listening.js';
import {listeningPlayer} from './audio.js?v=listen1';
import {stamp} from './illustrations.js';

const id=name=>document.getElementById(name);
const dialog=id('listenPanel'),speed=id('listenSpeed'),play=id('listenPlay');
let deck,timer,current,lessons,words,library,cards=false,owner;
const player=listeningPlayer({
 line:line=>{id('listenLine').textContent=line;},
 speed:()=>Number(speed.value),word:key=>words.get(key).en,
 done:()=>current?.done(),failed:()=>current?.failed(),fallback:()=>current?.fallback()
});

function draw({item,playing,phase,notice,previous}){
 const lesson=cards?null:lessons[item],word=cards?words.get(item):null;
 dialog.dataset.phase=phase;
 dialog.dataset.playing=String(playing);
 id('listenArt').innerHTML=cards?'':stamp(item,lesson);
 id('listenTitle').textContent=cards?word.en:lesson.title;
 id('listenSub').textContent=cards?(phase==='meaning'&&!id('listenHide').checked?word.zh:''):lesson.titleZh;
 id('listenIPA').textContent=cards&&ipa[item]?'/'+ipa[item]+'/':'';
 if(cards||id('listenLine').dataset.item!==String(item))id('listenLine').textContent=cards?'':lesson.sentences[0];
 id('listenLine').dataset.item=item;
 id('hideMeaning').hidden=!cards;
 const list=deck.playlist,total=Math.round(list.reduce((n,k)=>n+(seconds[k]||0),0)/Number(speed.value));
 const length=cards?'每张读两遍':total?`一轮 ${Math.floor(total/60)} 分 ${total%60} 秒`:'循环播放';
 id('listenCount').textContent=`播放列表 · 第 ${deck.position+1} / ${list.length} ${cards?'张':'篇'} · ${length}`;
 const queue=id('listenQueue');
 queue.replaceChildren();
 list.forEach((k,i)=>{
  const btn=document.createElement('button');
  btn.textContent=(i+1)+' · '+(cards?words.get(k).en:lessons[k].title+' · '+lessons[k].titleZh);
  btn.className='plain';btn.setAttribute('aria-current',String(i===deck.position));
  btn.onclick=()=>{id('queue').open=false;current.seek(i);};queue.appendChild(btn);
 });
 const label=phase==='retry'?'暂时播不了':cards?{first:'第 1 遍 · 先听，再跟读',gap:'等 2 秒，再听一次',second:'第 2 遍',meaning:id('listenHide').checked?'回想词义 · 5 秒':'看释义 · 5 秒'}[phase]:'故事循环';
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
 const ordered=id('listenOrder').value==='order';
 deck=rotation(cards?library.cards:library.stories,cards||ordered?[]:library.first,Math.random,ordered);
 current=session(deck,cards,player,draw);
 if(resume)current.toggle();else current.show();
}
export function openListening(state,catalog,vocab,today,reader){
 id('listenOrder').value='shuffle';id('queue').open=false;id('listenHide').checked=false;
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
 clearTimeout(timer);id('listenTimer').value='0';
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
id('listenOrder').onchange=()=>mode(cards);
id('listenHide').onchange=()=>current.show();
id('listenTimer').onchange=e=>{
 clearTimeout(timer);const minutes=Number(e.target.value);
 if(minutes)timer=setTimeout(()=>{release();dialog.close();},minutes*60000);
};
speed.onchange=()=>{player.rateChanged();current.show();};
document.addEventListener('visibilitychange',()=>{if(document.hidden)current?.pause();});
window.addEventListener('pagehide',()=>current?.pause());
