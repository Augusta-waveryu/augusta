import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalize,prepare,day,read,save,openDay,fresh,kind,correct,advance,finish,schedule} from '../../public/pet/core.js';
const lessons=JSON.parse(fs.readFileSync(new URL('../../public/pet/lessons.json',import.meta.url)));
const rows=JSON.parse(fs.readFileSync(new URL('../../public/pet/words.json',import.meta.url)));
const words=prepare(rows,lessons);
test('PDF sequence, categories, high frequency and edges',()=>{
 assert.equal(words.size,1199);
 assert.equal(rows.filter(r=>r[4]).length,230);
 assert.equal(new Set(rows.slice(770).map(r=>r[3])).size,48);
 for (const [group,n,first,last] of [
 ['r1',200,'a special offer','wonder'],['r2',200,'a variety of','within walking distance'],
 ['r3',200,'ability','yearbook'],['r4',170,'absolutely','waterway'],['p',429,'be anxious about','earn money']]){
  for(let i=1;i<=n;i++){
   const w=words.get(group+'-'+i);assert.ok(w.zh && w.en && w.page);
   assert.doesNotMatch(w.en,/[一-龥*]/);
  }
  assert.equal(words.get(group+'-1').en,first);
  assert.equal(words.get(group+'-'+n).en,last);
 }
});
test('Unique words, both sources, enough context to form cloze questions',()=>{
 assert.ok(lessons.length>=7);
 const ids=lessons.flatMap(l=>l.ids);
 assert.equal(ids.length,new Set(ids).size);
 for(const l of lessons){
  assert.ok(l.ids.length>=6&&l.ids.length<=8);
  const wc=l.sentences.join(' ').split(/\s+/).length;
  assert.ok(wc>=80&&wc<=120);
  assert.ok(l.ids.some(x=>x.startsWith('r'))&&l.ids.some(x=>x.startsWith('p')));
  for(const id of l.ids){
   const w=words.get(id);assert.equal(w.example,w.blank.replace('_____',w.en));
  }
 }
});
test('Allow case, punctuation, full-width letters, spaces, reject partial answers',()=>{
 assert.ok(correct(' ＬＯＯＫ   For！ ', 'look for'));assert.ok(!correct('look','look for'));
 assert.ok(!correct('',''));assert.ok(!correct('octapus','octopus'));
});
test('Calendar dates independent of clock time',()=>{
 assert.equal(day(new Date(2026,11,31,23,59))+1,day(new Date(2027,0,1,0,1)));
});
test('Absolute due dates, missed days, resets',()=>{
 let x=schedule(null,10,false);
 for(const i of [11,12,14,17,24]){assert.equal(x.due,i);x=schedule(x,i,false);}
 assert.equal(x.due,null);
 assert.equal(schedule(x,33,true).due,34);
 assert.equal(schedule({start:0},6,false).due,7);
});
test('Resume after reload, missed midnight and idempotent completion',()=>{
 const storage=new Map();storage.getItem=storage.get;storage.setItem=storage.set;
 let s=fresh(),a=openDay(s,lessons,10);
 a.stage='quiz';advance(a);a.typed='look';save(storage,s);
 s=read(storage);a=openDay(s,lessons,11);
 assert.equal(a.typed,'look');assert.equal(a.pos,1);
 while(a.stage==='quiz')advance(a);
 assert.equal(a.stage,'write');a.stage='rate';prepareSubmission(s);finish(s,11,lessons);finish(s,11,lessons);
 assert.equal(s.next,1);assert.equal(openDay(s,lessons,11).stage,'done');
 a=openDay(s,lessons,12);assert.equal(a.queue.length,12);
 assert.equal(kind(s,a.queue[0],words),'gap');
 assert.deepEqual(a.queue.slice(0,6),lessons[0].ids);
});
test('Finish month and all reviews without losing items or repeated lessons',()=>{
 const s=fresh();
 for(let i=0;i<45;i++){
  const a=openDay(s,lessons,i);
  if(i<30)assert.equal(a.idx,i);
  else assert.equal(a.idx,null);
  if(a.stage==='rest')continue;
  if(a.stage==='read')a.stage='quiz';
  while(a.stage==='quiz')advance(a);
  if(a.stage==='write')a.stage='rate';
  prepareSubmission(s);finish(s,i,lessons);
 }
 assert.equal(s.next,30);collect(s,lessons,44);assert.equal(Object.keys(s.badges).length,34);
 assert.ok(Object.values(s.items).every(w=>w.seen===6 && w.due===null));
});
test('All story sentences, target words and examples have local audio',()=>{
 const audio=new URL('../../public/pet/audio/',import.meta.url);
 const index=JSON.parse(fs.readFileSync(new URL('index.json',audio)));
 function check(clip,file){
  assert.equal(clip.file,file);
  assert.ok(fs.statSync(new URL(file,audio)).size>1024);
 }
 lessons.forEach((lesson,i)=>{
  const id=String(i+1).padStart(2,'0'),story=index.stories[i];
  check(story,'stories/'+id+'.mp3');
  assert.equal(story.cuts.length,lesson.lines.length);
  assert.equal(story.cuts[0],0);
  assert.ok(story.cuts.every((n,j)=>j===0||n>story.cuts[j-1]));
  for(const key of lesson.ids){
   check(index.words[key],'words/'+key+'.mp3');
   const line=lesson.lines.findIndex(line=>line.includes('['+key+']'))+1;
   check(index.examples[key],'examples/'+id+'-'+String(line).padStart(2,'0')+'.mp3');
  }
 });
});
import {roster,first,progressKey,changeReader,mistake,listMistakes} from '../../public/pet/profiles.js';
test('Every sentence has a Chinese gloss, including examples in the dictionary',()=>{
 for(const l of lessons){
  assert.ok(l.titleZh&&l.starterZh);
  assert.equal(l.lines.length,l.zh.length);
  assert.ok(l.zh.every(line=>/[一-龥]/.test(line)));
  for(const id of l.ids)assert.equal(words.get(id).exampleZh,l.zh[l.sentences.indexOf(words.get(id).example)]);
 }
});
test('Naming a legacy reader retains progress. Switching isolates histories and drafts.',()=>{
 const db=new Map();db.getItem=db.get;db.setItem=db.set;
 const old=fresh();old.next=2;old.writes.push({text:'First sentence'});
 save(db,old);
 assert.equal(roster(db).active,first);
 changeReader(db,'rename',first,'Red');
 const second=changeReader(db,'create',first,'Blue').active;
 assert.deepEqual(read(db,progressKey(second)),fresh());
 const other=read(db,progressKey(second));
 mistake(other,'r4-8','aq',100,'recall');
 save(db,other,progressKey(second));
 assert.throws(()=>changeReader(db,'create',second,'  ＲＥＤ  '));
 assert.throws(()=>changeReader(db,'rename',second,' '));
 assert.equal(roster(db).active,second);
 changeReader(db,'switch',first);
 assert.deepEqual(read(db,progressKey(first)),old);
 assert.equal(listMistakes(read(db,progressKey(second))).length,1);
});
test('A new error reopens a corrected word and preserves the total mistake count',()=>{
 const state=fresh();
 mistake(state,'p-166','look after',10,'gap');
 state.mistakes['p-166'].passed=true;
 mistake(state,'r4-8','aq',11,'recall');
 assert.equal(listMistakes(state)[0][0],'r4-8');
 mistake(state,'p-166','look',12,'recall');
 assert.deepEqual(listMistakes(state)[0],['p-166',{count:2,date:12,mode:'recall',last:'look',passed:false}]);
 assert.deepEqual(state.items,{});
});
import {heard,journey,collect,badges,focusGroup} from '../../public/pet/journey.js';
function prepareSubmission(s){
 const a=s.session;
 if(a.idx===null)return;
 heard(s,a.idx);
 for(const id of a.ids)heard(s,a.idx,id);
 a.composed=true;a.draft='I like the '+words.get(a.choice).en+'.';
}
test('No due words are exempt. Quiz or playback alone cannot earn a badge.',()=>{
 const s=fresh(),a=openDay(s,lessons,10);
 assert.equal(journey(s,lessons).percent,0);
 assert.equal(journey(s,lessons).total,5);
 a.stage='quiz';a.typed='aq';focusGroup(a,'gap');
 assert.equal(a.queue[0],a.ids[1]);
 focusGroup(a,'recall');assert.equal(a.typed,'aq');
 a.solved=true;focusGroup(a,'gap');
 assert.equal(a.pos,1);assert.equal(new Set(a.queue).size,6);
 while(a.stage==='quiz')advance(a);
 a.stage='rate';a.composed=true;
 assert.equal(finish(s,10,lessons),false);
 for(const id of a.ids)heard(s,0,id);
 assert.equal(finish(s,10,lessons),false);
 assert.deepEqual(collect(s,lessons,10),[]);
 heard(s,0);
 assert.equal(finish(s,10,lessons),true);
 assert.equal(journey(s,lessons).percent,100);
 assert.deepEqual(collect(s,lessons,10).map(b=>b.id),['day1']);
 assert.deepEqual(collect(s,lessons,11),[]);
 assert.equal(s.badges.day1,10);
});
test('Late submissions, review attribution, milestone grants and legacy migration are idempotent',()=>{
 const s=fresh();
 for(let i=0;i<7;i++){
  const a=openDay(s,lessons,i===0?1:i+2);
  if(i===0)openDay(s,lessons,2);
  if(i===1){openDay(s,lessons,3);assert.equal(journey(s,lessons).route[0].due,6);}
  a.stage='quiz';
  while(a.stage==='quiz')advance(a);
  prepareSubmission(s);a.stage='rate';
  assert.ok(finish(s,i+2,lessons));
  collect(s,lessons,i+2);
  assert.equal('five' in s.badges,i>=1);
  assert.equal('three' in s.badges,i>=2);
  assert.equal('week' in s.badges,i===6);
 }
 const old=structuredClone(s);
 delete old.badges;delete old.listening;delete old.session.composed;
 const saved=structuredClone(old);
 openDay(old,lessons,8);collect(old,lessons,8);
 assert.deepEqual(old.items,saved.items);
 assert.deepEqual(old.writes,saved.writes);
 assert.equal(badges(old,lessons).filter(b=>b.earned).length,10);
 assert.equal(openDay(old,lessons,9).idx,7);
 assert.equal(collect(old,lessons,9).length,0);
});
test('Legacy unfinished quiz retains exact drafts, flags, due dates and partial answers',()=>{
 const ids=lessons[1].ids.slice(),old=lessons[0].ids;
 const s={next:1,writes:[{date:55,id:old[0],text:'I went to the aquarium.'}],
  items:Object.fromEntries(old.map(k=>[k,{seen:1,start:55,due:56,again:false}])),
  session:{date:56,idx:1,ids,queue:[...old,...ids],pos:2,again:{[old[0]]:true},typed:'cu',stage:'quiz',hint:true,draft:'',choice:ids[0]},
  mistakes:{[old[0]]:{last:'aq',count:1,date:56,mode:'gap',passed:false}}};
 const snapshot=structuredClone(s);
 openDay(s,lessons,56);
 assert.deepEqual(collect(s,lessons,56).map(b=>b.id),['day1']);
 for(const field of Object.keys(snapshot))assert.deepEqual(s[field],snapshot[field]);
 assert.equal(journey(s,lessons).pending,4);
 assert.equal(journey(s,lessons).route[0].due,4);
 assert.equal(journey(s,lessons).route[1].status,'进行中');
 assert.equal(journey(s,lessons).tasks[0].done,false);
});
import {rounds,weekOf,dailyResult} from '../../public/pet/month.js';
test('30 bilingual stories, 180 distinct targets, correct cloze text and independent weekly keys',()=>{
 assert.equal(lessons.length,30);
 assert.equal(new Set(lessons.flatMap(l=>l.ids.map(k=>normalize(words.get(k).en)))).size,180);
 const seen=new Map();
 lessons.forEach((l,i)=>{
  assert.equal(l.ids.length,6);
  for(const k of l.ids){
   const w=words.get(k);
   assert.ok(w.en&&w.zh&&w.exampleZh&&w.blank.includes('_____'));
   assert.ok(l.sentences.includes(w.blank.replace('_____',w.en)));
   assert.ok(correct(w.en,w.en));
   seen.set(k,weekOf(i));
  }
 });
 const keys=['aquarium|give up|captain|by hand|treasure hunt','instrument|make up|documentary|forecast|set off',
 'destination|try on|dessert|sign up for|author','moth|instead of|reduce|keep in touch with|confidence'];
 assert.equal(rounds.length,4);
 rounds.forEach((set,i)=>{
  assert.equal(set.length,5);
  assert.equal(set.filter(([k])=>seen.get(k)===i).length,i?3:5);
  set.forEach(([k,prompt],j)=>{
   assert.equal(prompt.split('_____').length,2);
   assert.ok(seen.get(k)<=i);
   assert.ok(correct(keys[i].split('|')[j],words.get(k).en));
  });
 });
 assert.deepEqual(dailyResult({idx:1,ids:lessons[1].ids,queue:Array(12),missed:{[lessons[1].ids[0]]:true},composed:true}),{type:'day',n:2,right:5,review:true,wrote:true});
});
test('Distinct story cover and stamp for every lesson',async()=>{
 const {sky,scene,stamp}=await import('../../public/pet/illustrations.js');
 for(const draw of [sky,scene,stamp]){
  const drawings=Array.from({length:30},(_,i)=>draw(i));
  assert.equal(new Set(drawings).size,30);
  assert.ok(drawings.every(v=>!v.includes('undefined')));
 }
});
