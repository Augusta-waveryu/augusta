import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pools,rotation,session} from '../../public/pet/listening.js';
import {fresh,prepare} from '../../public/pet/core.js';
import {readFileSync} from 'node:fs';
const data=path=>JSON.parse(readFileSync(new URL('../../public/pet/'+path,import.meta.url)));
const lessons=data('lessons.json');
prepare(data('words.json'),lessons);
test('Use completed lessons only, both yesterday lessons first, independent of preview, work in progress and due queue',()=>{
 const s=fresh();
 assert.deepEqual(pools(s,lessons,25),{stories:[],first:[],cards:[]});
 Object.assign(s,{next:4,writes:[{date:22},{idx:5,date:24},{idx:3,date:24},{idx:1,date:25}],session:{idx:2},listening:{2:{story:true}},badges:{day3:20}});
 const snapshot=structuredClone(s);
 const p=pools(s,lessons,25);
 assert.deepEqual(p.stories,[0,5,3,1]);
 assert.deepEqual(p.first,[5,3]);
 assert.deepEqual(p.cards,[0,5,3,1].flatMap(i=>lessons[i].ids));
 assert.deepEqual(pools(s,lessons,27).first,[1]);
 assert.deepEqual(s,snapshot);
 assert.deepEqual(pools({...fresh(),next:3},lessons,27).first,[2]);
});
test('All published stories and targets map to local recordings; preview-only words cannot enter the pool',()=>{
 const audio=data('audio/index.json');
 const {cards,stories}=pools({...fresh(),next:lessons.length},lessons,27);
 assert.equal(cards.length,lessons.length*6);
 for(const i of stories)assert.ok(audio.stories[i].file);
 for(const id of cards)assert.ok(audio.words[id].file);
});
test('Ongoing shuffle cycles without repeats, including round boundaries. Previous/next walks real history',()=>{
 for(const items of [[1],['a','b'],[7,6,8,1,3]]){
  let calls=0;
  const d=rotation(items,items.slice(-1),()=>{calls++;return (calls%9)/10;});
  assert.equal(d.current,items.at(-1));assert.equal(d.hasPrevious,false);
  let last;
  for(let i=0;i<50;i++){
   const round=[];
   for(let j=0;j<items.length;j++){
    if(items.length>1)assert.notEqual(d.current,last);
    last=d.current;round.push(last);d.move(1);
    const next=d.current;
    d.move(-1);assert.equal(d.current,last);d.move(1);assert.equal(d.current,next);
   }
   assert.deepEqual(new Set(round),new Set(items));
  }
  if(items.length>1)assert.ok(calls>40);
 }
});
function harness(cards){
 let t=0,n=0,view;
 const tasks=new Map(),events=[];
 const clock={performance:{now:()=>t},clearTimeout:i=>tasks.delete(i),setTimeout:(f,ms)=>{tasks.set(++n,{f,at:t+ms});return n;}};
 const tick=ms=>{
  const end=t+ms;
  for(const [key,v] of tasks)if(v.at<=end){t=v.at;tasks.delete(key);v.f();}
  t=end;
 };
 const player={start:id=>events.push(id),stop(){},pause:()=>events.push('pause'),resume:()=>events.push('resume')};
 const s=session(rotation(['a','b'],['a']),cards,player,v=>view=v,clock);
 s.toggle();
 return {s,tick,events,view:()=>view};
}
test('Read twice. Pause freezes both 2s gap and 5s definition without replaying audio',()=>{
 const {s,tick,events,view}=harness(true);
 s.done();assert.equal(view().phase,'gap');
 tick(800);s.pause();tick(9000);s.toggle();tick(1199);assert.deepEqual(events,['a']);
 tick(1);assert.deepEqual(events,['a','a']);assert.equal(view().phase,'second');
 s.done();assert.equal(view().phase,'meaning');
 tick(1800);s.pause();tick(6100);s.toggle();tick(3199);
 assert.equal(view().phase,'meaning');tick(1);
 assert.equal(view().phase,'first');assert.deepEqual(events,['a','a','b']);
});
test('Skip, close, and pause cancel stale timers and suppress post-close callbacks',()=>{
 const {s,tick,events,view}=harness(true);
 s.done();s.move(1);tick(10000);assert.deepEqual(events,['a','b']);
 s.pause();s.done();assert.equal(view().playing,false);s.toggle();
 s.done();s.close();s.done();tick(20000);
 assert.deepEqual(events,['a','b','pause','resume']);
});
test('Stories advance automatically and pause at the current recording',()=>{
 const {s,events}=harness(false);
 for(let i=0;i<40;i++)s.done();
 assert.equal(events.length,41);s.pause();s.toggle();s.done();
 assert.deepEqual(events.slice(-4),['a','pause','resume','b']);
});
test('If both a recording and speech fail, back off and try the next learned track until exit',()=>{
 const {s,tick,events,view}=harness(false);
 s.failed();assert.equal(view().phase,'retry');tick(4999);assert.deepEqual(events,['a']);
 tick(1);assert.deepEqual(events,['a','b']);s.failed();tick(9999);assert.deepEqual(events,['a','b']);
 tick(1);assert.deepEqual(events,['a','b','a']);s.failed();s.close();tick(30000);
 assert.deepEqual(events,['a','b','a']);
});
