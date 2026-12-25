import {completedOrder} from './journey.js';

// Completion positions, not catalogue order: children can choose a second lesson.
export function pools(state,lessons,today){
 const dates=new Map();
 completedOrder(state).forEach((idx,i)=>{
  if(lessons[idx])dates.set(idx,state.writes[i]?.date);
 });
 const stories=[...dates.keys()];
 const first=stories.filter(idx=>dates.get(idx)===today-1);
 if(!first.length&&stories.length){
  const recent=stories.reduce((a,b)=>(dates.get(a)??-1)>(dates.get(b)??-1)?a:b);
  first.push(recent);
 }
 const cards=[...new Set(stories.flatMap(i=>lessons[i].ids))];
 return {stories,first,cards};
}

// Keep a bounded back stack, so Previous/Next retraces what was actually heard.
export function rotation(items,first=[],random=Math.random,sequential=false){
 if(!items.length)throw Error('Empty playlist');
 function shuffle(ids,last){
  if(sequential)return ids;
  for(let i=ids.length-1;i>0;i--){
   const j=Math.floor(random()*(i+1));
   [ids[i],ids[j]]=[ids[j],ids[i]];
  }
  if(ids.length>1&&ids[0]===last)[ids[0],ids[1]]=[ids[1],ids[0]];
  return ids;
 }
 let list=[...first,...shuffle(items.filter(x=>!first.includes(x)))],pos=0;
 return {
  get playlist(){return list.slice(Math.floor(pos/items.length)*items.length,Math.floor(pos/items.length)*items.length+items.length);},
  get position(){return pos%items.length;},
  seek(index){if(Number.isInteger(index)&&index>=0&&index<items.length)pos+=index-pos%items.length;},
  get current(){return list[pos];},
  get hasPrevious(){return pos>0;},
  move(step){
   if(step<0){pos=Math.max(0,pos-1);return;}
   if(++pos===list.length){
    list=list.slice(-items.length);
    pos=list.length;
    list.push(...shuffle([...items],list[list.length-1]));
   }
  }
 };
}

// The two waits use wall-clock time, independent of the playback rate.
// The player handles media playback only. It must not emit learning events.
export function session(deck,cards,player,draw,clock=globalThis){
 let playing=false,phase='first',timer,until,remaining=0,started=false;
 let notice='',retryDelay=5000;
 const now=()=>clock.performance.now();
 function show(){draw({item:deck.current,playing,phase,notice,previous:deck.hasPrevious});}
 function reset(){
  clock.clearTimeout(timer);player.stop();started=false;remaining=0;phase='first';notice='';
 }
 function move(step){
  reset();deck.move(step);run();
 }
 function run(){
  show();
  if(!playing)return;
  if(phase==='gap'||phase==='meaning'||phase==='retry'){
   until=now()+remaining;
   timer=clock.setTimeout(()=>{
    if(phase!=='gap')move(1);
    else {phase='second';run();}
   },remaining);
  }else if(started)player.resume();
  else{
   started=true;
   player.start(deck.current,cards);
  }
 }
 function pause(){
  if(!playing)return;
  playing=false;
  if(started)player.pause();
  else{clock.clearTimeout(timer);remaining=Math.max(0,until-now());}
  show();
 }
 return {
  move,pause,show,
  seek(i){reset();deck.seek(i);run();},
  toggle(){
   if(playing)return pause();
   playing=true;
   run();
  },
  done(){
   if(!playing||!started)return;
   started=false;retryDelay=5000;
   if(!cards)return move(1);
   phase=phase==='first'?'gap':'meaning';
   remaining=phase==='gap'?2000:5000;
   run();
  },
  fallback(){notice='设备语音';show();},
  failed(){
   if(!playing||!started)return;
   reset();phase='retry';remaining=retryDelay;
   retryDelay=Math.min(30000,retryDelay*2);
   notice='请检查网络，稍后自动续播。';
   run();
  },
  close(){playing=false;reset();}
 };
}
