import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../../public/pet/lessons.json' with {type:'json'};
import {limitsFor} from '../../public/pet/month.js';
const limits=limitsFor(catalog.length);
import {run,points,provisionRoom} from '../../lib/pet-room.js';
export function memory(){
 const data=new Map();
 return {
  async read(id){return structuredClone(data.get(id));},
  async write(id,room,version){
   if((data.get(id)?.version??null)!==version)throw Object.assign(Error(),{conflict:true});
   data.set(id,{room:structuredClone(room),version:(version??0)+1});
  }
 };
}
const host='a'.repeat(64),token='b'.repeat(64);
const event={type:'day',n:2,right:6,review:true,wrote:true,date:100,badges:2};
test('Score range and first-attempt rules',()=>{
 assert.equal(points(event).points,30);
 assert.equal(points({...event,review:false,right:3}).points,20);
 assert.equal(points({...event,type:'week',right:5}).points,10);
 for(const change of [{wrote:false},{n:limits.count+1},{n:0},{right:7},{badges:limits.badges+1},{type:'other'},{type:'week',n:limits.weeks+1},{review:1}])
  assert.throws(()=>points({...event,...change}));
});
test('Room isolation, concurrent joins, token validation, duplicate attempts, periods and closure',async()=>{
 const store=memory(),r=(args,t=100)=>run(store,args,t);
 const {code,adminKey}=await provisionRoom(store,100);
 const other=await provisionRoom(store,100);
 const member={code,token,op:'join',name:'Test',avatar:1};
 await Promise.all([r(member),r({...member,name:'Blue',token:'c'.repeat(64)})]);
 const first=await r(member);
 assert.equal(first.members.length,2);
 assert.ok(!JSON.stringify(first).includes('auth'));
 await assert.rejects(r({...member,token:'x'}));
 await assert.rejects(r({...member,token:'e'.repeat(64),name:'<tag>'}));
 const submit={op:'submit',code,token,event};
 await assert.rejects(r({...submit,code:other.code}));
 await assert.rejects(r({...submit,token:host}));
 await assert.rejects(r({...submit,event:{...event,date:99}}));
 await Promise.all([r(submit),r(submit)]);
 const board=await r({...submit,event:{...event,right:0}});
 assert.equal(board.members[0].total,30);
 const extra=await r({...submit,event:{...event,n:3}});
 assert.deepEqual([extra.members[0].total,extra.members[0].stories,extra.members[0].days],[30,3,1]);
 const weekEvent={...event,n:1,type:'week',right:4};
 await r({...submit,event:weekEvent});
 const later=await r({op:'manage',code,adminKey},110);
 assert.deepEqual([later.members[0].today,later.members[0].week,later.members[0].total],[0,0,38]);
 const ongoing=await r({...submit,event:{...event,n:4,date:132}},132);
 assert.deepEqual([ongoing.members[0].today,ongoing.members[0].week,ongoing.members[0].total],[30,30,68]);
 await assert.rejects(r({op:'close',code,token}));
 await r({op:'close',code,adminKey});
 await assert.rejects(r({op:'view',code,token}));
});
test('Existing reading distance appears on join, with no backdated points',async()=>{
 const store=memory(),r=args=>run(store,args,100);
 const {code,adminKey}=await provisionRoom(store,100);
 const join={code,token,op:'join',name:'Star',avatar:1,stories:7,badges:10};
 await assert.rejects(r({...join,stories:limits.count+1}));
 await assert.rejects(r({...join,badges:limits.badges+1}));
 const [m]=(await r(join)).members;
 assert.deepEqual([m.stories,m.badges,m.total,m.days],[7,10,0,0]);
 const [next]=(await r({op:'submit',token,code,event:{...event,n:8,badges:11}})).members;
 assert.deepEqual([next.stories,next.badges,next.total,next.days],[8,11,30,1]);
});

import {migrate} from './migrate_admin.mjs';
import {createHash} from 'node:crypto';
const digest=t=>createHash('sha256').update(t).digest('hex');
test('Only the server-generated key grants management and closure for one room',async()=>{
 const store=memory(),r=args=>run(store,args,100);
 const {code,adminKey}=await provisionRoom(store,100);
 const other=await provisionRoom(store,100);
 assert.match(adminKey,/^[0-9a-f]{64}$/);
 assert.notEqual(adminKey,host);
 const {room}=await store.read(code);
 assert.ok(!JSON.stringify(room).includes(adminKey));
 const joined=await r({op:'join',code,token,avatar:1,name:'Kid'});
 assert.equal(joined.start,undefined);
 for(const op of ['manage','close']){
  for(const value of [undefined,code,host,token,room.adminDigest,other.adminKey,null,{},'']){
   await assert.rejects(r({op,code,adminKey:value,token,host:true}),{status:403});
  }
 }
 const publicBoard=await r({op:'view',code,token,host:true});
 assert.deepEqual(publicBoard,joined);
 assert.ok(!JSON.stringify(publicBoard).match(/admin|auth|host|start|token/i));
 const management=await r({op:'manage',code,adminKey});
 assert.equal(management.start,100);
 assert.ok(!JSON.stringify(management).match(/admin|auth|host|token/i));
 await r({op:'close',code,adminKey});
 await assert.rejects(r({op:'manage',code,adminKey}),{status:403});
});
test('Legacy upgrade preserves members, events and scores and retires the local host',async()=>{
 const db=memory(),code='ABCD2345',adminKey='d'.repeat(64);
 const r=args=>run(db,{code,...args},100);
 await db.write(code,{host:digest(host),start:99,members:[]},null);
 await r({op:'join',name:'Kid',avatar:2,token});
 await r({op:'submit',token,event});
 await r({op:'submit',token,event:{type:'week',n:1,right:3,date:100,badges:3}});
 const board=await r({op:'view',token});
 const orig=await db.read(code);
 const upgraded=await migrate(db,code,adminKey);
 assert.deepEqual(upgraded.members,orig.room.members);
 assert.equal(upgraded.start,99);
 assert.equal(upgraded.host,undefined);
 assert.deepEqual(await migrate(db,code,adminKey),upgraded);
 await assert.rejects(migrate(db,code,host));
 await assert.rejects(r({op:'manage',adminKey:host}),{status:403});
 await assert.rejects(r({op:'close',token:host}),{status:403});
 await assert.rejects(r({op:'view',token:host}),{status:403});
 assert.deepEqual(await r({op:'view',token}),board);
 assert.equal((await r({op:'manage',adminKey})).members[0].total,36);
});
test('Concurrent learner update stops migration without replacing scores',async()=>{
 const db=memory(),code='ABCD2345';
 await db.write(code,{host:digest(host),start:99,members:[]},null);
 const racing={...db,async write(...args){
  await run(db,{op:'join',token,code,name:'Late',avatar:0},100);
  return db.write(...args);
 }};
 await assert.rejects(migrate(racing,code,'d'.repeat(64)),{conflict:true});
 assert.equal((await db.read(code)).room.members[0].name,'Late');
});

test('Persistent rooms admit new members after a year, retain old points and honour published limits',async()=>{
 const db=memory(),initial=limitsFor(30),extended=limitsFor(31);
 const {code,adminKey}=await provisionRoom(db,100);
 const join={op:'join',code,name:'One',token,avatar:1};
 await run(db,join,100,initial);
 const submit={op:'submit',token,code,event:{...event,n:30,badges:34}};
 await run(db,submit,100,initial);
 const late=await run(db,{...join,name:'Two',token:host},465,initial);
 assert.equal(late.members.length,2);
 assert.equal(late.members[0].total,30);
 const next={...submit,event:{...event,n:31,badges:35,date:465}};
 await assert.rejects(run(db,next,465,initial));
 await run(db,next,465,extended);
 await run(db,next,465,extended);
 await run(db,{...next,event:{type:'week',n:5,date:465,badges:35,right:5}},465,extended);
 const result=await run(db,{op:'manage',code,adminKey},465,extended);
 assert.equal(result.start,100);
 assert.equal(result.currentWeek,4);
 assert.ok(!('end' in result));
 const m=result.members[0];
 assert.deepEqual([m.stories,m.badges,m.days,m.today,m.week,m.total,m.challenges[4]],[31,35,2,40,40,70,10]);
 const later=await run(db,{op:'view',code,token},830,extended);
 assert.deepEqual([later.members[0].today,later.members[0].week,later.members[0].total],[0,0,70]);
 await assert.rejects(run(db,{...next,event:{...next.event,n:32}},830,extended));
});

test('Extra lessons grow distance and badges once, never improve a daily result or count as extra days',async()=>{
 const store=memory(),r=(args,t=100)=>run(store,args,t);
 const {code,adminKey}=await provisionRoom(store,100);
 await r({op:'join',code,token,name:'Pine',avatar:0});
 const send=(changes,t=100)=>r({op:'submit',code,token,event:{...event,...changes}},t);
 await send({n:1,stories:1,badges:1,review:false,right:3});
 await assert.rejects(send({n:12,stories:12}));
 await assert.rejects(send({n:12,stories:0}));
 await Promise.all([send({n:12,stories:2}),send({n:12,stories:2})]);
 await assert.rejects(send({n:2,stories:3,badges:4}),{status:409});
 const view=async date=>{
  const [m]=(await r({op:'manage',adminKey,code},date)).members;
  return [m.stories,m.days,m.badges,m.today,m.total];
 };
 assert.deepEqual(await view(100),[2,1,2,20,20]);
 await send({n:12,date:101,stories:2},101);
 assert.deepEqual(await view(101),[2,1,2,0,20]);
 await send({n:2,date:101,stories:3,badges:5},101);
 await send({n:3,date:101,stories:4,badges:6,review:false},101);
 assert.deepEqual(await view(101),[4,2,6,30,50]);
});

import {avatar,avatarNames,trackColor} from '../../public/pet/avatars.js';
test('Room creation is unavailable over HTTP. All 24 original portraits work and old IDs remain stable.',async()=>{
 const store=memory();
 for(const version of [undefined,2,3])
  await assert.rejects(run(store,{op:'create',version,adminKey:host},100),{status:403});
 const {code}=await provisionRoom(store,100);
 assert.equal(avatarNames.length,24);
 assert.equal(new Set(avatarNames).size,24);
 assert.equal(new Set(avatarNames.map((_,i)=>avatar(i).split('<g stroke=')[1])).size,24);
 const enter=(i,name='Kid '+i)=>run(store,{op:'join',name,code,avatar:i,token:String(i+1).padStart(64,'0')},100);
 for(let i=0;i<avatarNames.length;i++){
  const {members}=await enter(i);
  assert.equal(members[i].avatar,i);
  assert.match(trackColor(i),/^#[\da-f]{6}$/i);
 }
 const replay=await enter(2,'New name');
 assert.equal(replay.members[2].name,'Kid 2');
 for(const i of [24,-1,1.5])await assert.rejects(enter(i));
 for(const name of ['<b>','x@x.com','1234567','   ','A\nB'])await assert.rejects(enter(1,name));
});
test('Only an organiser can hide the board, which redacts all peer rows without changing scores',async()=>{
 const store=memory(),{code,adminKey}=await provisionRoom(store,100);
 const r=x=>run(store,{code,...x},100);
 await r({op:'join',name:'Blue',token,avatar:3});
 await r({op:'join',name:'Gray',token:host,avatar:7});
 const submit={op:'submit',token,event};
 const before=await r(submit);
 for(const bad of [{token},{adminKey:token},{adminKey,hideScores:'false'}])
  await assert.rejects(r({op:'visibility',hideScores:true,...bad}));
 const action={op:'visibility',adminKey,hideScores:true};
 assert.equal((await r(action)).members.length,2);
 const v=(await store.read(code)).version;
 await r(action);
 assert.equal((await store.read(code)).version,v);
 for(const input of [submit,{op:'view',token},{op:'join',token,name:'Blue',avatar:3}]){
  const board=await r(input);
  assert.equal(board.hideScores,true);
  assert.deepEqual(board.members,before.members.slice(0,1));
 }
 await r({...action,hideScores:false});
 assert.deepEqual(await r({op:'view',token}),before);
});
