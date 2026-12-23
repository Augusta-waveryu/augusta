import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {newID} from '../../public/pet/cloud.js';
import {fresh} from '../../public/pet/core.js';
import {run,provisionRoom} from '../../lib/pet-room.js';
import {profilePath} from '../../lib/pet-profile.js';
import {lookupBudget,addressOf} from '../../lib/pet-lookup.js';
import {indexRoom} from './index_names.mjs';
process.env.PET_HANDOFF_KEY=randomBytes(32).toString('hex');
function memory(){
 const data=new Map();
 return {data,async read(k){return structuredClone(data.get(k));},
 async write(k,room,v){
  if((data.get(k)?.version??null)!==v)throw Object.assign(Error(),{conflict:true});
  data.set(k,{room:structuredClone(room),version:(v??0)+1});
 }};
}
const req={name:'Mint',avatar:7};
const find=(db,args=req)=>run(db,{op:'nicknameFind',...args});
const claim=(db,choice,args=req)=>run(db,{op:'nicknameClaim',...args,choice});
const read=(db,token)=>run(db,{op:'profileRead',token});
const denied={status:403};
const save=(db,token,profile,revision=0)=>run(db,{op:'profileSave',token,revision,profile});
async function make(db,avatar=7,room=false){
 const token=newID(),state={...fresh(),avatar};
 if(room)state.race=room;
 await save(db,token,{name:req.name,state});
 return token;
}
test('Nickname needs a matching explicit avatar. Selection never leaks a bearer ID',async()=>{
 const db=memory(),master=await make(db);
 await make(db,4);
 for(const avatar of [null,undefined,'7',-1,24,6])await assert.rejects(find(db,{name:'Mint',avatar}),denied);
 const {matches}=await find(db,{name:' ＭＩＮＴ ',avatar:7});
 assert.equal(matches.length,1);
 assert.deepEqual(Object.keys(matches[0]).sort(),['avatar','badges','choice','name','stories']);
 const {choice}=matches[0];
 await assert.rejects(claim(db,choice,{...req,avatar:4}),denied);
 await assert.rejects(claim(db,'invalid'),denied);
 const {token}=await claim(db,choice);
 assert.notEqual(token,master);
 assert.deepEqual((await read(db,token)).profile,(await read(db,master)).profile);
 await assert.rejects(run(db,{op:'transferIssue',token}),denied);
 await assert.rejects(run(db,{op:'profileGuard',token,enabled:false}),denied);
 const {profile,revision}=await read(db,token);
 await assert.rejects(save(db,token,{...profile,name:'Other'},revision),denied);
 profile.state.hideZh=true;
 await save(db,token,profile,revision);
 assert.equal((await read(db,master)).profile.state.hideZh,true);
});
test('Same-name match is selected by its own progress; opt-in protection revokes previous sessions',async()=>{
 const db=memory(),a=await make(db),b=await make(db);
 const {profile}=await read(db,b);
 profile.state.writes=[{date:20500,id:'r4-8',text:'test'}];profile.state.next=1;profile.state.badges={day1:20500};
 await save(db,b,profile,1);
 const choices=(await find(db)).matches;
 assert.deepEqual(choices.map(x=>[x.stories,x.badges]),[[1,1],[0,0]]);
 const {token}=await claim(db,choices[0].choice);
 assert.equal((await read(db,token)).profile.state.next,1);
 assert.equal((await read(db,a)).profile.state.next,0);
 await run(db,{op:'profileGuard',token:b,enabled:true});
 await assert.rejects(read(db,token),denied);
 await assert.rejects(claim(db,choices[0].choice),denied);
 assert.equal((await find(db)).matches.length,1);
 await run(db,{op:'profileGuard',token:b,enabled:false});
 await assert.rejects(read(db,token),denied);
 assert.equal((await find(db)).matches.length,2);
});
test('Private migration adds only pointers and keeps the original race credential on the server',async()=>{
 const db=memory(),room=await provisionRoom(db);
 const race={name:req.name,code:room.code,token:'f'.repeat(64),pending:[]};
 await run(db,{op:'join',...race,avatar:req.avatar});
 const master=await make(db,7,race);
 const prior=await read(db,master);
 db.data.delete(addressOf(prior.profile));
 await assert.rejects(indexRoom(db,room.code,'bad'));
 await assert.rejects(find(db),denied);
 const info=await indexRoom(db,room.code,room.adminKey);
 assert.equal(info.indexed,1);
 const {token}=await claim(db,(await find(db)).matches[0].choice);
 const {profile,revision}=await read(db,token);
 assert.notEqual(profile.state.race.token,race.token);
 const board=await run(db,{op:'view',code:room.code,token:profile.state.race.token});
 assert.equal(board.members.length,1);
 profile.state.hideZh=true;
 await save(db,token,profile,revision);
 assert.equal((await read(db,master)).profile.state.race.token,race.token);
 assert.equal((await db.read(profilePath(master))).room.revision,2);
});
test('Public lookup is bounded; late window resets',async()=>{
 const db=memory();
 for(let i=0;i<20;i++)await lookupBudget(db,'a',0);
 await assert.rejects(lookupBudget(db,'a',1),{status:429});
 await lookupBudget(db,'a',300001);
});
