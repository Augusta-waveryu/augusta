import test from 'node:test';
import assert from 'node:assert/strict';
import {newID,formatID,parseID} from '../../public/pet/cloud.js';
import {mergeProfiles} from '../../public/pet/merge.js';
import {fresh,prepare,openDay,finish,advance,startExtra} from '../../public/pet/core.js';
import {collect,heard} from '../../public/pet/journey.js';
import {mistake} from '../../public/pet/profiles.js';
import {profilePath} from '../../lib/pet-profile.js';
import {run,provisionRoom} from '../../lib/pet-room.js';
import lessons from '../../public/pet/lessons.json' with {type:'json'};
import words from '../../public/pet/words.json' with {type:'json'};
prepare(words,lessons);
const day=20000;
function database(conflicts=0){
 const db=new Map();
 return {
  async read(key){return structuredClone(db.get(key));},
  async write(key,room,version){
   if(conflicts-->0||(db.get(key)?.version??null)!==version)throw Object.assign(Error(),{conflict:true});
   db.set(key,{room:structuredClone(room),version:(version??0)+1});
  }
 };
}
function reader(){
 const state=fresh();openDay(state,lessons,day);
 return {state,name:'Mint'};
}
function complete(s){
 const a=s.session;
 heard(s,a.idx);for(const id of a.ids)heard(s,a.idx,id);
 a.stage='quiz';while(a.stage==='quiz')advance(a);
 a.draft='I like '+a.choice;a.composed=true;a.stage='rate';
 assert.ok(finish(s,a.date,lessons));collect(s,lessons,a.date);
}
const save=(db,token,revision,profile)=>run(db,{op:'profileSave',token,revision,profile});
const read=(db,token)=>run(db,{op:'profileRead',token});
test('Private ID, old sequential records, read isolation, range checks, no replayed writes',async()=>{
 const db=database(),token=newID(),profile=reader();
 assert.equal(parseID(formatID(token).toLowerCase()),token);
 complete(profile.state);delete profile.state.writes[0].idx;
 const first=await save(db,token,0,profile);
 assert.deepEqual(await save(db,token,0,profile),first);
 assert.deepEqual(await save(db,token,1,profile),first);
 assert.deepEqual((await read(db,token)).profile,profile);
 assert.equal((await db.read(profilePath(token))).version,1);
 assert.ok(!JSON.stringify(await db.read(profilePath(token))).includes(token));
 for(const id of [newID(),'','Mint','ABC12345',token.slice(1),null])await assert.rejects(read(db,id),{status:403});
 await assert.rejects(save(db,newID(),1,profile),{status:403});
 for(const update of [{avatar:24},{next:501},{session:{stage:'bad'}},{badges:{day3:day}},{race:{host:true}},{history:{bad:[]}}, {items:{}}])
  await assert.rejects(save(db,token,1,{...profile,state:{...profile.state,...update}}),{status:400});
 await assert.rejects(save(db,token,1,reader()),{status:400});
});
test('Two same-revision writers rebase attempts once; lost replies cannot duplicate mistakes',async()=>{
 const db=database(),token=newID(),base=reader();
 await save(db,token,0,base);
 const id=lessons[0].ids[0];
 const edits=['one','two'].map(answer=>{
  const profile=structuredClone(base),s=profile.state;
  mistake(s,id,answer,day,'recall');
  s.history={[crypto.randomUUID()]:[day,id,'recall',answer,false]};return profile;
 });
 await Promise.all(edits.map(p=>save(db,token,1,p)));
 const winner=await read(db,token);
 assert.equal(winner.revision,2);
 const merged=edits.reduce((current,local)=>mergeProfiles(base,local,current,lessons,day),winner.profile);
 assert.equal(merged.state.mistakes[id].count,2);
 const results=await Promise.all([save(db,token,2,merged),save(db,token,2,merged)]);
 assert.deepEqual(results[0],results[1]);
 assert.equal(results[0].revision,3);
 const again=mergeProfiles(base,edits[0],results[0].profile,lessons,day);
 assert.equal(again.state.mistakes[id].count,2);
 assert.equal(Object.keys(again.state.history).length,2);
});
test('Different stories, preferences, reviews and pending events survive cross-device merging',async()=>{
 const base=reader();complete(base.state);
 const pending={type:'day',n:1};
 base.state.race={token:'a'.repeat(64),pending:[pending]};
 const a=structuredClone(base),b=structuredClone(base);
 startExtra(a.state,lessons,day,1);complete(a.state);
 b.state.hideZh=true;
 b.state.race.pending=[];a.state.race.pending.push({type:'day',n:2});
 heard(b.state,3,lessons[3].ids[0]);
 const result=mergeProfiles(base,a,b,lessons,day).state;
 assert.equal(result.next,2);assert.equal(result.hideZh,true);
 assert.equal(result.race.pending.length,1);assert.equal(result.race.pending[0].n,2);
 assert.equal(result.badges.day2,day);
 assert.equal(openDay(result,lessons,day+1).queue.length,18);
 assert.ok(result.listening[3].words[lessons[3].ids[0]]);
});
test('Room conditional write contention retries, concurrent event types and identical posts score once',async()=>{
 const db=database(),{code}=await provisionRoom(db,day),token='b'.repeat(64);
 const submit=event=>run(db,{op:'submit',code,token,event:{date:day,badges:1,...event}},day);
 await run(db,{op:'join',code,name:'Mint',avatar:5,token},day);
 let left=2;
 const write=db.write;
 db.write=async(...args)=>{
  if(left-->0)throw Object.assign(Error(),{conflict:true});
  return write(...args);
 };
 const lesson={type:'day',n:1,right:6,review:false,wrote:true,stories:1};
 await Promise.all([submit(lesson),submit(lesson),submit({type:'week',n:1,right:5})]);
 const [m]=(await run(db,{op:'view',token,code},day)).members;
 assert.deepEqual([m.total,m.days,m.stories],[35,1,1]);
});

import {readVersion} from '../../lib/pet-blob.js';
test('A compressed read uses the matching storage ETag only, and retries when bytes changed',async()=>{
 let reads=0;
 const get=async(key,options)=>{
  assert.equal(options.headers['Accept-Encoding'],'identity');
  const n=++reads;
  return {blob:{etag:'W/"'+n+'"'},stream:JSON.stringify({n})};
 };
 const head=async()=>({etag:'"2"'});
 assert.deepEqual(await readVersion('fixture',get,head),{version:'"2"',room:{n:2}});
 assert.equal(reads,2);
 await assert.rejects(readVersion('fixture',get,head),{status:503});
 await assert.rejects(readVersion('fixture',async()=>({blob:{etag:''},stream:'{}'})),{status:503});
});
