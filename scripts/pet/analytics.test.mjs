import {test} from 'node:test';
import assert from 'node:assert/strict';
import {run,provisionRoom} from '../../lib/pet-room.js';
import {linkProfile} from '../../lib/pet-links.js';
import {profilePath} from '../../lib/pet-profile.js';
import {mergeProfiles} from '../../public/pet/merge.js';
import {fresh,prepare,openDay,finish,startExtra} from '../../public/pet/core.js';
import {heard} from '../../public/pet/journey.js';
import lessons from '../../public/pet/lessons.json' with {type:'json'};
import words from '../../public/pet/words.json' with {type:'json'};
prepare(words,lessons);
const date=20003; // Monday
const token='a'.repeat(64),id='M'.repeat(20);
function database(){
 const data=new Map(),reads=[];
 return {data,reads,async read(key){reads.push(key);return structuredClone(data.get(key));},
  async write(key,room,version){
   assert.equal(data.get(key)?.version??null,version);
   data.set(key,{room:structuredClone(room),version:(version??0)+1});
  }};
}
async function setup(){
 const db=database(),room=await provisionRoom(db,date-40);
 const post=(body,d=date)=>run(db,{code:room.code,...body},d);
 const join=(name='Blue',key=token)=>post({op:'join',token:key,name,avatar:0},date-14);
 const stats=()=>post({op:'analytics',...room});
 const save=(state,revision=0)=>post({op:'profileSave',token:id,profile:{name:'Private',state},revision});
 const race={code:room.code,token,name:'Blue',pending:[]};
 return {room,db,post,join,stats,save,race};
}
test('Only this room admin can read aggregates; failed auth never reads profile pointers',async()=>{
 const {room,db,post,join,stats}=await setup();
 const other=await provisionRoom(db,date);
 assert.equal((await stats()).progress,null);
 assert.equal((await stats()).trend.length,14);
 await join();db.reads.length=0;
 for(const key of [undefined,token,other.adminKey])await assert.rejects(post({op:'analytics',token,adminKey:key}),{status:403});
 assert.ok(db.reads.every(k=>k===room.code));
 assert.equal((await post({op:'view',token,adminKey:room.adminKey})).rows,undefined);
 await post({op:'close',...room});
 await assert.rejects(stats(),{status:403});
});
test('Distinct activity, story receipts, exact denominators, challenge zero, weekly boundary and no secrets',async()=>{
 const {room,db,post,join,stats,save,race}=await setup();
 await join();await join('Mint','b'.repeat(64));
 const submit=(n,d,type='day',right=6)=>post({op:'submit',token,event:{date:d,type,n,right,review:false,wrote:true,badges:3}});
 await submit(1,date-1);await submit(2,date);await submit(3,date);await submit(3,date);
 await submit(1,date,'week',0);
 const time=date*86400000+789;
 const s={...fresh(),race,activity:{[date]:time},history:{},
  items:{'r4-8':{start:date-2,due:date,again:false,seen:1},
         'p-166':{start:date-2,due:date-1,again:false,seen:1}},
  reviewed:{[date]:['r4-8']}};
 const event=(d,mode,ok,word='r4-8')=>s.history[crypto.randomUUID()]=[d,word,mode,'secret answer',ok];
 event(date-15,'recall',true);event(date,'gap',false);event(date,'gap',true);
 event(date,'recall',false,'p-166');event(date,'retry',true);event(date,'sentence',true);
 await save(s);
 const copy=structuredClone(db.data),a=await stats();
 assert.deepEqual(await stats(),a);assert.deepEqual(db.data,copy);
 assert.deepEqual([a.children,a.synced,a.stories,a.badges,a.activeToday,a.activeWeek],[2,1,3,3,1,1]);
 assert.equal(a.meanDays,1);assert.equal(a.progress,3/(2*lessons.length));
 assert.deepEqual(a.trend.at(-1),{date,active:1,stories:2});
 assert.deepEqual(a.trend.at(-2),{date:date-1,active:1,stories:1});
 assert.deepEqual(a.today.map(b=>b.count),[1,0,0,1,0]);
 assert.deepEqual(a.week.map(b=>b.count),[1,1,0,0,0,0]);
 assert.deepEqual(a.challenges[0],{week:1,participants:1,mean:0});
 assert.equal(a.challenges[1].mean,null);
 assert.deepEqual([a.right,a.attempts,a.pending,a.reviewed],[1,3,1,1]);
 assert.equal(a.mistakes.length,2);assert.equal(a.mistakes[0].en,'aquarium');
 assert.deepEqual(a.rows.map(r=>[r.due,r.at,r.total]),[[1,time,50],[null,null,0]]);
 for(const text of [token,id,'secret answer','Private',room.adminKey,'profile-'])assert.ok(!JSON.stringify(a).includes(text));
});
test('Backfill matches actual token and code, never nickname, disconnect invalidates link',async()=>{
 const {room,db,join,stats,save,race}=await setup();
 const s={...fresh(),race,history:{[crypto.randomUUID()]:[date,'r4-8','gap','test',true]}};
 await save(s);await join();
 assert.equal((await stats()).synced,0);
 const key=profilePath(id);
 assert.equal(await linkProfile(db,key,{...race,token:'b'.repeat(64)}),false);
 assert.equal(await linkProfile(db,key,race),true);
 const snapshot=structuredClone(db.data);
 assert.equal(await linkProfile(db,key,race),true);assert.deepEqual(snapshot,db.data);
 assert.equal((await stats()).right,1);
 await save({...s,race:{...race,code:(await provisionRoom(db,date)).code}},1);
 assert.equal((await stats()).synced,0);
 assert.equal((await stats()).attempts,0);
 assert.equal(db.data.get(room.code).room.members.length,1);
});
test('A solved due word counts immediately; extra story and multi-device merge preserve it once',async()=>{
 const {join,stats,save,race}=await setup();await join();
 const s={...fresh(),race,items:{'r4-8':{start:date-1,due:date,again:false,seen:1}},
  next:1,writes:[{date:date-1,id:'r4-8',text:'old'}]};
 const a=openDay(s,lessons,date);
 a.stage='quiz';a.solved=true;
 await save(s);assert.equal((await stats()).reviewed,1);assert.equal((await stats()).pending,0);
 heard(s,1);a.ids.forEach(k=>heard(s,1,k));
 a.pos=a.queue.length;a.stage='rate';a.composed=true;
 assert.equal(finish(s,date,lessons),true);assert.equal(startExtra(s,lessons,date),true);
 const second=structuredClone(s);
 second.reviewed[date].push('p-166');second.activity={[date]:date*86400000};
 s.activity={[date]:date*86400000+1};
 const merged=mergeProfiles(null,{state:s},{state:second},lessons,date).state;
 assert.equal(merged.activity[date],date*86400000+1);
 assert.equal(merged.reviewed[date].length,2);
 await save(s,1);
 assert.equal((await stats()).reviewed,1);
 await assert.rejects(save({...s,activity:{[date]:1}},2),{status:400});
 await assert.rejects(save({...s,reviewed:{[date]:['garbage']}},2),{status:400});
});
test('Dated legacy mistakes appear once without inventing attempts or double counting a retry',async()=>{
 const {join,save,race,stats}=await setup();await join();
 const error={last:'hidden',count:12,date,mode:'gap',passed:true};
 const s={...fresh(),race,mistakes:{'r4-8':error,'p-166':{...error,date:date-15}}};
 await save(s);
 const a=await stats();
 assert.deepEqual([a.legacyMisses,a.attempts,a.activeToday,a.mistakes.length,a.mistakes[0].misses],[1,0,1,1,1]);
 assert.ok(!JSON.stringify(a).includes('hidden'));
 s.history={[crypto.randomUUID()]:[date,'r4-8','gap','hidden',false],
  [crypto.randomUUID()]:[date,'r4-8','retry','hidden',false]};
 await save(s,1);
 const b=await stats();
 assert.deepEqual([b.legacyMisses,b.attempts,b.mistakes[0].misses],[0,1,1]);
 assert.deepEqual(await stats(),b);
});
