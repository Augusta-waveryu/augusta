import {test} from 'node:test';
import assert from 'node:assert/strict';
import {run,points} from '../../lib/pet-room.js';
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
 for(const change of [{wrote:false},{n:31},{n:0},{right:7},{badges:35},{type:'other'},{type:'week',n:5},{review:1}])
  assert.throws(()=>points({...event,...change}));
});
test('Room isolation, concurrent joins, token validation, duplicate attempts, periods and closure',async()=>{
 const store=memory(),r=(args,t=100)=>run(store,args,t);
 const {code}=await r({op:'create',token:host});
 const other=await r({op:'create',token:host});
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
 await assert.rejects(r({...submit,event:{...event,n:3}}));
 const weekEvent={...event,n:1,type:'week',right:4};
 await r({...submit,event:weekEvent});
 const later=await r({op:'view',code,token:host},110);
 assert.deepEqual([later.members[0].today,later.members[0].week,later.members[0].total],[0,0,38]);
 await assert.rejects(r({...submit,event:{...event,n:4,date:132}},132));
 await assert.rejects(r({op:'close',code,token}));
 await r({op:'close',code,token:host});
 await assert.rejects(r({op:'view',code,token}));
});
test('Existing reading distance appears on join, with no backdated points',async()=>{
 const store=memory(),r=args=>run(store,args,100);
 const {code}=await r({op:'create',token:host});
 const join={code,token,op:'join',name:'Star',avatar:1,stories:7,badges:10};
 await assert.rejects(r({...join,stories:31}));
 await assert.rejects(r({...join,badges:35}));
 const [m]=(await r(join)).members;
 assert.deepEqual([m.stories,m.badges,m.total,m.days],[7,10,0,0]);
 const [next]=(await r({op:'submit',token,code,event:{...event,n:8,badges:11}})).members;
 assert.deepEqual([next.stories,next.badges,next.total,next.days],[8,11,30,1]);
});
