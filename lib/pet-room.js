import {challengeScore} from '../public/pet/challenge-score.js';
import {deviceMember,lookup} from './pet-lookup.js';
import {handoff} from './pet-handoff.js';
import {analytics} from './pet-analytics.js';
import {profileRequest} from './pet-profile.js';
import {avatarNames} from '../public/pet/avatars.js';
import {roomNameAllowed} from '../public/pet/identity.js';
import catalog from '../public/pet/lessons.json' with {type:'json'};
import {limitsFor,weekOf,dailyLimit} from '../public/pet/month.js';
import {randomBytes,createHash,timingSafeEqual} from 'node:crypto';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const hash=t=>createHash('sha256').update(t).digest('hex');
const validKey=k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k);
const adminHash=(id,key)=>hash('pet-manager-v1:'+id+':'+key);
const denied='请使用家长保存的完整管理链接';
export function issueAdminKey(){
 return randomBytes(32).toString('hex');
}
export function authorize(room,id,key){
 return validKey(key)&&validKey(room.adminDigest)&&
  timingSafeEqual(Buffer.from(room.adminDigest,'hex'),Buffer.from(adminHash(id,key),'hex'));
}
// Only the offline migration tool and new-room creation can issue credentials.
export function upgradeRoom(room,id,key){
 requireThat(!room.closed&&!room.adminDigest&&validKey(room.host)&&validKey(key),'房间不适合迁移');
 const {host,...rest}=room;
 return {...rest,adminDigest:adminHash(id,key)};
}
const code=()=>Array.from(randomBytes(8),v=>alphabet[v%32]).join('');
export const today=()=>Math.floor((Date.now()+8*3600000)/86400000);
function requireThat(ok,msg='请求格式不正确',status=400){
 if(!ok)throw Object.assign(new Error(msg),{status});
}
const inRange=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const published=limitsFor(catalog.length);
export function points(e,limits=published){
 requireThat(e&&typeof e==='object'&&inRange(e.badges,0,limits.badges));
 if(e.type==='week'){
  requireThat(inRange(e.n,1,limits.weeks)&&inRange(e.right,0,5));
  return {key:'w'+e.n,points:challengeScore(e.right)};
 }
 requireThat(e.type==='day'&&inRange(e.n,1,limits.count)&&inRange(e.right,0,6)&&
   typeof e.review==='boolean'&&e.wrote===true&&(!e.review||e.n>1));
 return {key:'d'+e.n,points:15+Math.round(10*e.right/6)+(e.review?5:0)};
}
function board(room,date,limits){
 const monday=date-(date+3)%7;
 return {...(room.hideScores?{hideScores:true}:{}),lessonCount:limits.count,currentWeek:Math.min(limits.weeks-1,weekOf(Math.max(0,date-room.start))),members:room.members.map(m=>{
  const events=Object.values(m.events);
  const sum=since=>events.reduce((p,e)=>p+(e.date>=since?e.points:0),0);
  return {stories:m.stories,name:m.name,avatar:m.avatar,days:new Set(events.filter(e=>e.key.startsWith('d')).map(e=>e.date)).size,
    badges:m.badges,today:sum(date),week:sum(monday),total:sum(room.start),
    challenges:Array.from({length:limits.weeks},(_,i)=>m.events['w'+(i+1)]?.points??null)};
 })};
}
// Private provisioning for isolated tests. No HTTP operation can create rooms.
export async function provisionRoom(store,date=today()){
 const id=code(),key=issueAdminKey();
 await store.write(id,{adminDigest:adminHash(id,key),start:date,members:[]},null);
 return {code:id,adminKey:key};
}
// A storage adapter must atomically compare the read version before replacing it.
export async function run(store,input,date=today(),limits=published){
 requireThat(input&&typeof input==='object');
 const {op,adminKey}=input;
 let {token}=input;
 if(op==='nicknameFind'||op==='nicknameClaim')return lookup(store,input);
 if((op==='view'||op==='submit')&&typeof token==='string'&&token.startsWith('R.D1.'))token=await deviceMember(store,token,input.code);
 if(['transferIssue','transferPreview','transferClaim'].includes(op))return handoff(store,input);
 if(op==='profileRead'||op==='profileSave'||op==='profileGuard')return profileRequest(store,input,date);
 requireThat(op!=='create','请使用已有的房间码加入',403);
 const admin=op==='analytics'||op==='manage'||op==='visibility'||op==='close';
 const id=input.code;
 const validId=typeof id==='string'&&/^[A-HJ-NP-Z2-9]{8}$/.test(id);
 if(admin)requireThat(validId&&validKey(adminKey),denied,403);
 else{
  requireThat(validId,'请检查 8 位房间码');
  requireThat(['join','view','submit'].includes(op)&&validKey(token));
 }
 const credential=admin?null:hash(token);
 for(let attempt=0;attempt<8;attempt++){
  const saved=await store.read(id);
  if(admin)requireThat(saved&&!saved.room.closed&&authorize(saved.room,id,adminKey),denied,403);
  else requireThat(saved&&!saved.room.closed,'房间码无效或房间已关闭',404);
  const {room,version}=saved;
  if(op==='analytics')return analytics(store,id,room,date,board(room,date,limits));
  if(op==='manage')return {code:id,start:room.start,...board(room,date,limits)};
  let member=room.members.find(m=>m.auth===credential);

  let changed=false;
  if(op==='join'){
   requireThat(date>=room.start&&room.host!==credential,'暂时不能加入这个房间');
   const {name,avatar,stories=0,badges=0}=input;
   requireThat(inRange(stories,0,limits.count)&&inRange(badges,0,limits.badges));
   requireThat(roomNameAllowed(name)&&inRange(avatar,0,avatarNames.length-1),'请使用简短昵称和预设头像');
   if(!member){
    requireThat(room.members.length<30,'房间已满');
    requireThat(!room.members.some(m=>m.name.toLowerCase()===name.toLowerCase()),'昵称重复，请换个昵称',409);
    member={auth:credential,joined:date,name,avatar,stories,events:{},badges};
    room.members.push(member);changed=true;
   }
  }else if(op==='visibility'){
   requireThat(typeof input.hideScores==='boolean');
   changed=!!room.hideScores!==input.hideScores;
   if(changed)room.hideScores=input.hideScores;
  }else if(op==='close'){
   delete room.adminDigest;room.members=[];room.closed=true;changed=true;
  }else if(op==='submit'){
   requireThat(member,'请先加入房间',403);
   const e=input.event,{key,points:value}=points(e,limits);
   if(!member.events[key]){
    requireThat(inRange(e.date,Math.max(room.start,member.joined??room.start),date),'成绩日期不在比赛期间');
    // Keep a receipt for every story, even when the date already has a score.
    // The version check below serialises simultaneous submissions and retries.
    let extra=false;
    if(e.type==='day'){
     const done=Object.values(member.events).filter(r=>r.key.startsWith('d')&&r.date===e.date).length;
     requireThat(done<dailyLimit,'今天两课都学完了，明天再来吧',409);
     extra=done>0;
     const previous=member.stories||0;
     // Older queued submissions used sequential lesson numbers as their count.
     if(e.stories!==undefined)requireThat(inRange(e.stories,1,Math.min(previous+1,limits.count)));
     member.stories=e.stories===undefined?Math.max(previous,e.n):Math.min(limits.count,previous+1);
    }
    member.events[key]={date:e.date,key,points:extra?0:value};
    member.badges=Math.max(member.badges,e.badges);
    changed=true;
   }
  }else requireThat(op==='view'&&member,'请先加入房间',403);
  if(changed){
   try{await store.write(id,room,version);}
   catch(err){
    if(!err.conflict)throw err;
    await new Promise(resolve=>setTimeout(resolve,Math.random()*Math.min(1200,120*2**attempt)+60));
    continue;
   }
  }
  const visible=room.hideScores&&!admin?{...room,members:[member]}:room;
  return {code:id,...(admin?{start:room.start}:{}),...board(visible,date,limits)};
 }
 requireThat(false,'进度已保留，稍后会自动同步。',503);
}
