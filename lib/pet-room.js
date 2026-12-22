import {randomBytes,createHash} from 'node:crypto';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const hash=t=>createHash('sha256').update(t).digest('hex');
const code=()=>Array.from(randomBytes(8),v=>alphabet[v%32]).join('');
export const today=()=>Math.floor((Date.now()+8*3600000)/86400000);
function requireThat(ok,msg='请求格式不正确',status=400){
 if(!ok)throw Object.assign(new Error(msg),{status});
}
const inRange=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
export function points(e){
 requireThat(e&&typeof e==='object'&&inRange(e.badges,0,34));
 if(e.type==='week'){
  requireThat(inRange(e.n,1,4)&&inRange(e.right,0,5));
  return {key:'w'+e.n,points:e.right*2};
 }
 requireThat(e.type==='day'&&inRange(e.n,1,30)&&inRange(e.right,0,6)&&
   typeof e.review==='boolean'&&e.wrote===true&&(!e.review||e.n>1));
 return {key:'d'+e.n,points:15+Math.round(10*e.right/6)+(e.review?5:0)};
}
function board(room,date){
 const monday=date-(date+3)%7;
 return {end:room.start+29,members:room.members.map(m=>{
  const events=Object.values(m.events);
  const sum=since=>events.reduce((p,e)=>p+(e.date>=since?e.points:0),0);
  return {stories:m.stories,name:m.name,avatar:m.avatar,days:events.filter(e=>e.key.startsWith('d')).length,
    badges:m.badges,today:sum(date),week:sum(monday),total:sum(room.start),
    challenges:Array.from({length:4},(_,i)=>m.events['w'+(i+1)]?.points??null)};
 })};
}
// A storage adapter must atomically compare the read version before replacing it.
export async function run(store,input,date=today()){
 requireThat(input&&typeof input==='object');
 const {op,token}=input;
 requireThat(typeof token==='string'&&/^[a-f0-9]{64}$/.test(token));
 const credential=hash(token);
 if(op==='create'){
  const id=code();
  const room={host:credential,start:date,members:[]};
  await store.write(id,room,null);
  return {code:id,...board(room,date)};
 }
 const id=input.code;
 requireThat(typeof id==='string'&&/^[A-HJ-NP-Z2-9]{8}$/.test(id),'请检查 8 位房间码');
 for(let attempt=0;attempt<5;attempt++){
  const saved=await store.read(id);
  requireThat(saved&&!saved.room.closed,'房间码无效或房间已关闭',404);
  const {room,version}=saved;
  const host=room.host===credential;
  let member=room.members.find(m=>m.auth===credential);
  const active=date>=room.start&&date<room.start+30;
  let changed=false;
  if(op==='join'){
   requireThat(active&&!host,'暂时不能加入这个房间');
   const {name,avatar,stories=0,badges=0}=input;
   requireThat(inRange(stories,0,30)&&inRange(badges,0,34));
   requireThat(typeof name==='string'&&/^[\p{L}\p{N}_-]{1,12}$/u.test(name)&&!/\d{7}/.test(name)&&inRange(avatar,0,5),'请使用简短昵称和预设头像');
   if(!member){
    requireThat(room.members.length<30,'房间已满');
    requireThat(!room.members.some(m=>m.name.toLowerCase()===name.toLowerCase()),'昵称重复，请换个昵称',409);
    member={auth:credential,joined:date,name,avatar,stories,events:{},badges};
    room.members.push(member);changed=true;
   }
  }else if(op==='close'){
   requireThat(host,'只有组织者能关闭房间',403);
   room.members=[];room.closed=true;changed=true;
  }else if(op==='submit'){
   requireThat(member,'请先加入房间',403);
   const e=input.event,{key,points:value}=points(e);
   if(!member.events[key]){
    requireThat(active,'30 天比赛已结束');
    requireThat(inRange(e.date,Math.max(room.start,member.joined??room.start),date),'成绩日期不在比赛期间');
    if(e.type==='day')requireThat(!Object.values(member.events).some(r=>r.key.startsWith('d')&&r.date===e.date),'每天只计一次晨读分数',409);
    member.events[key]={date:e.date,key,points:value};
    if(e.type==='day')member.stories=Math.max(member.stories||0,e.n);
    member.badges=Math.max(member.badges,e.badges);
    changed=true;
   }
  }else requireThat(op==='view'&&(host||member),'请先加入房间',403);
  if(changed){
   try{await store.write(id,room,version);}
   catch(err){
    if(!err.conflict)throw err;
    await new Promise(resolve=>setTimeout(resolve,60+Math.random()*180));
    continue;
   }
  }
  return {code:id,...board(room,date)};
 }
 requireThat(false,'同学们正在同时提交，请稍后刷新',503);
}
