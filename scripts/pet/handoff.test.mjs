import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {run} from '../../lib/pet-room.js';
import {handoff} from '../../lib/pet-handoff.js';
import {newID} from '../../public/pet/cloud.js';
import {fresh} from '../../public/pet/core.js';

process.env.PET_HANDOFF_KEY=randomBytes(32).toString('hex');
function memory(){
 const data=new Map();
 return {data,async read(k){return structuredClone(data.get(k));},
 async write(k,room,v){
  if((data.get(k)?.version??null)!==v)throw Object.assign(Error(),{conflict:true});
  data.set(k,{room:structuredClone(room),version:(v??0)+1});
 }};
}
async function register(db,avatar=3,count=2){
 const token=newID();
 const state={...fresh(),avatar};
 for(let i=0;i<count;i++)state.writes.push({date:20200+i,idx:i,id:['r4-8','r4-8'][i],text:'Example'});
 if(count===2)state.writes[1].id=second;
 state.next=count;
 const profile={name:'Mint',state};
 await run(db,{op:'profileSave',profile,revision:0,token});
 const {pin}=await run(db,{op:'transferIssue',token});
 return {token,fields:{name:'mint',avatar,pin}};
}
import lessons from '../../public/pet/lessons.json' with {type:'json'};
const second=lessons[1].lines.join(' ').match(/\[([\w-]+)\]/)[1];
const preview=(db,fields)=>run(db,{op:'transferPreview',...fields});
const claim=(db,fields)=>run(db,{op:'transferClaim',...fields});
const denied={status:403};
test('Only the original authenticated device can issue a PIN. PIN previews require proof',async()=>{
 const db=memory(),{token,fields}=await register(db);
 await assert.rejects(run(db,{op:'transferIssue',token:newID()}),denied);
 for(const wrong of [{avatar:0},{name:'someone'},{pin:''},{pin:fields.pin+'3'}])
  await assert.rejects(preview(db,{...fields,...wrong}),denied);
 const result=await preview(db,fields);
 assert.deepEqual(result,{name:'Mint',avatar:3,stories:2,badges:0});
 assert.equal(JSON.stringify([...db.data]).includes(token),false);
 const saved=[...db.data].filter(([k])=>k.startsWith('handoff-'));
 assert.equal(Object.hasOwn(saved[0][1].room.tickets[0],'pin'),false);
});
test('Duplicate nickname and avatar keep separate histories. Concurrent claims cannot replay',async()=>{
 const db=memory(),a=await register(db),b=await register(db,3,0);
 assert.equal((await preview(db,a.fields)).stories,2);
 assert.equal((await preview(db,b.fields)).stories,0);
 const r=await Promise.allSettled([claim(db,a.fields),claim(db,a.fields)]);
 assert.deepEqual(r.filter(t=>t.status==='fulfilled').map(t=>t.value.token),[a.token]);
 assert.equal((await claim(db,b.fields)).token,b.token);
 await assert.rejects(claim(db,a.fields),denied);
});
test('New codes invalidate prior grants, five misses disable recovery, expired codes fail',async()=>{
 const db=memory(),{token,fields}=await register(db);
 const fresh=await run(db,{op:'transferIssue',token});
 await assert.rejects(preview(db,fields),denied);
 fields.pin=fresh.pin;
 const bad={...fields,pin:fields.pin==='123456'?'123457':'123456'};
 for(let i=0;i<5;i++)await assert.rejects(preview(db,bad),denied);
 await assert.rejects(claim(db,fields),denied);
 const {pin,until}=await handoff(db,{op:'transferIssue',token});
 await assert.rejects(handoff(db,{op:'transferClaim',...fields,pin},until),denied);
});
