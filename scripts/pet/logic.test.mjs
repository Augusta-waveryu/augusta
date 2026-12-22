import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {normalize,prepare,day,read,save,openDay,startExtra,fresh,kind,correct,advance,finish,schedule} from '../../public/pet/core.js';
const lessons=JSON.parse(fs.readFileSync(new URL('../../public/pet/lessons.json',import.meta.url)));
const rows=JSON.parse(fs.readFileSync(new URL('../../public/pet/words.json',import.meta.url)));
const words=prepare(rows,lessons);
test('PDF sequence, categories, high frequency and edges',()=>{
 assert.equal(words.size,rows.length);
 for(const [id,en,zh,group] of rows.slice(1199)){
  assert.match(id,/^extra-[a-z0-9-]+$/);
  assert.ok(en&&zh&&group);
 }
 assert.equal(rows.slice(0,1199).filter(r=>r[4]).length,230);
 assert.equal(new Set(rows.slice(770,1199).map(r=>r[3])).size,48);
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
  if(!l.ids.some(x=>x.startsWith('extra-')))assert.ok(l.ids.some(x=>x.startsWith('r'))&&l.ids.some(x=>x.startsWith('p')));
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
test('Finish all published stories and reviews without losing items or repeated lessons',()=>{
 const s=fresh();
 for(let i=0;i<lessons.length+15;i++){
  const a=openDay(s,lessons,i);
  if(i<lessons.length)assert.equal(a.idx,i);
  else assert.equal(a.idx,null);
  if(a.stage==='rest')continue;
  if(a.stage==='read')a.stage='quiz';
  while(a.stage==='quiz')advance(a);
  if(a.stage==='write')a.stage='rate';
  prepareSubmission(s);finish(s,i,lessons);
 }
 assert.equal(s.next,lessons.length);collect(s,lessons,lessons.length+14);assert.equal(Object.keys(s.badges).length,lessons.length+4);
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
import {course,weekOf,dailyResult,limitsFor} from '../../public/pet/month.js';
test('All bilingual stories, distinct targets, correct cloze text and independent weekly keys',()=>{
 assert.ok(lessons.length>=30);
 const {rounds,themes}=course(lessons,words);
 assert.equal(new Set(lessons.flatMap(l=>l.ids.map(k=>normalize(words.get(k).en)))).size,lessons.length*6);
 const seen=new Map();
 lessons.forEach((l,i)=>{
  assert.equal(l.ids.length,6);
  assert.ok(l.title&&l.question&&l.prompt&&l.starter&&l.starterZh);
  if(l.image){
   assert.match(l.image,/^[a-z0-9_-]+\.(svg|png|webp)$/i);
   assert.ok(fs.statSync(new URL('../../public/pet/art/'+l.image,import.meta.url)).size>0);
  }
  if(i>0&&weekOf(i-1)===weekOf(i))assert.ok(!l.theme&&!l.challenge,'Only register a theme or challenge on the first day of a week');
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
 assert.equal(rounds.length,limitsFor(lessons.length).weeks);
 assert.ok(themes.every(Boolean));
 rounds.forEach((set,i)=>{
  assert.equal(set.length,5);
  assert.equal(new Set(set.map(q=>q[0])).size,5);
  assert.equal(set.filter(([k])=>seen.get(k)===i).length,i?3:5);
  set.forEach(([k,prompt],j)=>{
   assert.equal(prompt.split('_____').length,2);
   assert.ok(seen.get(k)<=i);
   const expected=keys[i]?.split('|')[j]??set[j][2];
   if(expected)assert.ok(correct(expected,words.get(k).en));
   else assert.equal(prompt,words.get(k).blank);
  });
 });
 assert.deepEqual(dailyResult({idx:1,ids:lessons[1].ids,queue:Array(12),missed:{[lessons[1].ids[0]]:true},composed:true}),{type:'day',n:2,right:5,review:true,wrote:true});
});
test('Distinct story cover and stamp for every lesson',async()=>{
 const {sky,scene,stamp}=await import('../../public/pet/illustrations.js');
 for(const draw of [scene,stamp]){
  const drawings=lessons.map((l,i)=>draw(i,l));
  assert.equal(new Set(drawings).size,lessons.length);
  assert.ok(drawings.every(v=>!v.includes('undefined')));
 }
});
test('A new story reopens a resting profile without changing existing review dates or badges',()=>{
 const s=fresh(),old=lessons.slice(0,30);
 s.next=30;
 const prev=old.at(-1).ids;
 s.items[prev[0]]=schedule(null,80,false);
 const a=openDay(s,old,81);
 assert.equal(a.stage,'quiz');
 a.typed='draft';
 const more=[...old,{...old[0],titleZh:'新故事',badge:'新徽章',theme:'新一周'}];
 assert.equal(openDay(s,more,81).typed,'draft');
 advance(a);assert.ok(finish(s,81,old));
 collect(s,old,81);
 const due=s.items[prev[0]].due;
 const day31=openDay(s,more,81);
 assert.equal(day31.idx,30);assert.equal(day31.priorReview,true);
 assert.equal(day31.queue.length,6);
 const {themes,rounds}=course(more,words);
 assert.equal(themes[4],'新一周');
 assert.equal(rounds[4].length,5);
 assert.deepEqual([29,30,36,37,44].map(weekOf),[3,4,4,5,6]);
 assert.equal(weekOf(730),104);
 day31.stage='quiz';
 while(day31.stage==='quiz')advance(day31);
 prepareSubmission(s);day31.stage='rate';assert.ok(finish(s,81,more));
 assert.deepEqual(collect(s,more,81).map(b=>b.name),['新徽章']);
 assert.equal(s.badges.month,81);
 assert.equal(s.items[prev[0]].due,due);
 assert.equal(openDay(s,more,82).queue.length,7);
 const waiting=fresh();waiting.next=30;
 assert.equal(openDay(waiting,old,91).stage,'rest');
 assert.equal(openDay(waiting,more,91).idx,30);
});

function completeLesson(s,at){
 const a=s.session;
 a.stage='quiz';
 while(a.stage==='quiz')advance(a);
 prepareSubmission(s);a.stage='rate';
 assert.ok(finish(s,at,lessons));
 assert.equal(finish(s,at,lessons),false);
 collect(s,lessons,at);
}
test('One optional lesson, no third lesson, independent queues, awards and five review dates',()=>{
 const s=fresh();
 openDay(s,lessons,10);
 assert.equal(startExtra(s,lessons,10),false);
 for(let i=0;i<2;i++){
  if(i)assert.ok(startExtra(s,lessons,10));
  assert.equal(s.session.idx,i);
  assert.deepEqual(s.session.queue,lessons[i].ids);
  completeLesson(s,10);
  assert.equal(openDay(s,lessons,10).stage,'done');
  assert.equal(startExtra(s,lessons,10,i),false);
  assert.equal(startExtra(s,lessons,10,lessons.length),false);
 }
 assert.deepEqual(Object.keys(s.badges),['day1','day2']);
 assert.equal(journey(s,lessons).route.filter(n=>n.done).length,2);
 const before=structuredClone(s);
 assert.equal(startExtra(s,lessons,10),false);
 assert.equal(startExtra(s,lessons,10,8),false);
 assert.deepEqual(s,before);
 assert.deepEqual(collect(s,lessons,10),[]);
 const ids=lessons.slice(0,2).flatMap(l=>l.ids);
 for(const date of [11,12,14,17,24]){
  const a=openDay(s,lessons,date);
  assert.equal(new Set(a.queue).size,a.queue.length);
  for(const k of ids){
   assert.equal(s.items[k].due,date);
   assert.equal(s.items[k].start,10);
   assert.ok(a.queue.includes(k));
  }
  completeLesson(s,date);
 }
 assert.ok(ids.every(k=>s.items[k].seen===6&&s.items[k].due===null));
});
test('Old profile, jump ahead, paused extra overnight, fill skipped lessons and earn first-week badge',()=>{
 const s=fresh();
 openDay(s,lessons,20);completeLesson(s,20);
 delete s.writes[0].idx;
 const old=structuredClone(s.writes[0]);
 assert.equal(startExtra(s,lessons,21),false);
 assert.ok(startExtra(s,lessons,20,8));
 s.session.paused=true;s.session.draft='Keep me';
 const a=openDay(s,lessons,21);
 assert.equal(a.idx,8);assert.ok(!a.paused&&!a.extra);
 assert.equal(a.draft,'Keep me');assert.equal(a.queue.length,12);
 completeLesson(s,21);
 assert.equal(s.items[lessons[8].ids[0]].start,21);
 assert.equal(s.items[lessons[0].ids[0]].start,20);
 assert.equal(s.badges.day9,21);
 for(let i=1;i<=6;i++){
  const date=21+Math.floor(i/2);
  if(i%2)assert.ok(startExtra(s,lessons,date));
  else openDay(s,lessons,date);
  assert.equal(s.session.idx,i);
  if(i%2)assert.equal(s.session.queue.length,6);
  completeLesson(s,date);
  assert.equal('week' in s.badges,i===6);
 }
 assert.deepEqual(s.writes[0],old);
 assert.equal(s.badges.three,21);
 assert.ok(startExtra(s,lessons,24));assert.equal(s.session.idx,7);
 completeLesson(s,24);
 assert.equal(openDay(s,lessons,25).idx,9);
});
test('No extra after the last story until a new one is published',()=>{
 const s=fresh();
 openDay(s,lessons,10);completeLesson(s,10);
 assert.equal(startExtra(s,lessons.slice(0,1),10),false);
 assert.ok(startExtra(s,lessons,10));
});

import {joinName} from '../../public/pet/profiles.js';
import {showInstallHint} from '../../public/pet/identity.js';
test('The selected reader supplies the nickname, only unnamed readers need to choose one',()=>{
 const g={people:[{id:'a',name:'小熊 Mia'},{id:'b',name:''}]};
 assert.equal(joinName(g,'a','Different'), '小熊 Mia');
 assert.equal(joinName(g,'b','  Ｍint  '),'Mint');
 assert.equal(g.people[1].name,'');
 for(const bad of ['','小熊 mia','1234567','x@x.com','<script>'])assert.throws(()=>joinName(g,'b',bad));
});
test('Only iPad Safari in browser mode needs the Home Screen hint',()=>{
 const ipad={userAgent:'Mozilla (iPad) Version/17.0 Mobile Safari/604',maxTouchPoints:5,platform:'iPad'};
 assert.ok(showInstallHint(ipad));
 assert.ok(!showInstallHint({...ipad,standalone:true}));
 for(const agent of ['iPhone','iPad CriOS','iPad FxiOS','iPad MicroMessenger'])
  assert.ok(!showInstallHint({...ipad,userAgent:ipad.userAgent.replace('iPad',agent)}));
 const mac={userAgent:'Macintosh Version/17.3 Safari/605',platform:'MacIntel',maxTouchPoints:0};
 assert.ok(!showInstallHint(mac));
 assert.ok(showInstallHint({...mac,maxTouchPoints:5}));
});
