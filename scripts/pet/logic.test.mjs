import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {prepare,day,read,save,openDay,fresh,kind,correct,advance,finish,schedule} from '../../public/pet/core.js';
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
 assert.equal(a.stage,'write');a.stage='rate';finish(s,11);finish(s,11);
 assert.equal(s.next,1);assert.equal(openDay(s,lessons,11).stage,'done');
 a=openDay(s,lessons,12);assert.equal(a.queue.length,12);
 assert.equal(kind(s,a.queue[0],words),'gap');
 assert.deepEqual(a.queue.slice(0,6),lessons[0].ids);
});
test('Finish week and all reviews without losing items or repeated lessons',()=>{
 const s=fresh();
 for(let i=0;i<22;i++){
  const a=openDay(s,lessons,i);
  if(i<7)assert.equal(a.idx,i);
  else assert.equal(a.idx,null);
  if(a.stage==='rest')continue;
  if(a.stage==='read')a.stage='quiz';
  while(a.stage==='quiz')advance(a);
  if(a.stage==='write')a.stage='rate';
  finish(s,i);
 }
 assert.equal(s.next,7);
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
