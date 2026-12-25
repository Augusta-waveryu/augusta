import {addressOf,indexName,isDevice,openDevice,reference,verifyDevice} from './pet-lookup.js';
import {randomUUID} from 'node:crypto';
import {linkProfile} from './pet-links.js';
import {createHash,timingSafeEqual} from 'node:crypto';
import catalog from '../public/pet/lessons.json' with {type:'json'};
import {validName,roomNameAllowed} from '../public/pet/identity.js';
import {avatarNames} from '../public/pet/avatars.js';
import {limitsFor} from '../public/pet/month.js';

const digest=value=>createHash('sha256').update(value).digest('hex');
const ids=catalog.map(l=>l.lines.flatMap(line=>[...line.matchAll(/\[([\w-]+)\]/g)].map(m=>m[1])));
const words=new Set(ids.flat()),limits=limitsFor(ids.length);
const int=(v,max,min=0)=>Number.isInteger(v)&&v>=min&&v<=max;
const date=v=>int(v,100000);
const index=v=>int(v,ids.length-1);
const text=(v,n)=>typeof v==='string'&&v.length<=n;
const bool=v=>typeof v==='boolean';
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function check(pass,message='档案内容需要核对，请先保留这台设备的记录。',status=400){
 if(!pass)throw Object.assign(new Error(message),{status});
}
function fields(value,allowed){
 const keys=allowed.split(' ');
 check(obj(value)&&Object.keys(value).every(k=>keys.includes(k)));
}
function map(value,predicate){
 check(obj(value)&&Object.entries(value).every(([k,v])=>predicate(k,v)));
}
const optional=(value,fn)=>value===undefined||fn(value);
function validateSession(a){
 if(a===null)return;
 fields(a,'date idx ids queue priorReview pos again draft choice composed stage typed hint solved drafts missed started oral extra paused');
 check(date(a.date)&&(a.idx===null||index(a.idx))&&JSON.stringify(a.ids)===JSON.stringify(ids[a.idx]||[]));
 check(Array.isArray(a.queue)&&a.queue.every(k=>words.has(k))&&new Set(a.queue).size===a.queue.length);
 check(a.ids.every(k=>a.queue.includes(k))&&int(a.pos,a.queue.length)&&optional(a.choice,k=>a.queue.includes(k)));
 check(['read','quiz','write','rate','done','rest'].includes(a.stage)&&
  (a.stage!=='quiz'||a.pos<a.queue.length)&&(a.idx!==null||!['read','write'].includes(a.stage)));
 for(const key of ['priorReview','composed','hint','solved','started','oral','extra','paused'])check(optional(a[key],bool));
 for(const key of ['again','missed'])map(a[key]??{},(k,v)=>words.has(k)&&bool(v));
 map(a.drafts??{},(k,v)=>words.has(k)&&obj(v)&&text(v.typed,100)&&bool(v.hint));
 check(optional(a.typed,v=>text(v,100))&&optional(a.draft,v=>text(v,500)));
}
export function validateProfile(profile){
 fields(profile,'name state');
 const {name,state:s}=profile;
 check(name===''||validName(name));
 fields(s,'next writes items session listening badges mistakes rounds rate hideZh race avatar history activity reviewed');
 map(s.activity??{},(k,v)=>date(+k)&&String(+k)===k&&int(v,Number.MAX_SAFE_INTEGER)&&Math.floor((v+28800000)/86400000)===+k);
 map(s.reviewed??{},(k,v)=>date(+k)&&String(+k)===k&&Array.isArray(v)&&v.length<=words.size&&
  new Set(v).size===v.length&&v.every(id=>words.has(id)));
 check(int(s.next,ids.length)&&Array.isArray(s.writes)&&s.writes.length===s.next);
 const seen=new Set();
 s.writes.forEach((entry,i)=>{
  fields(entry,'idx date id text');
  const idx=entry.idx??i;
  check(index(idx)&&!seen.has(idx)&&date(entry.date)&&ids[idx].includes(entry.id)&&text(entry.text,500));
  seen.add(idx);
 });
 map(s.items,(k,v)=>words.has(k)&&obj(v)&&date(v.start)&&(v.due===null||date(v.due))&&int(v.seen,100000,1)&&bool(v.again));
 validateSession(s.session);
 map(s.badges??{},(k,v)=>date(v)&&(['three','five','week','month'].includes(k)||(/^day[1-9]\d*$/.test(k)&&seen.has(Number(k.slice(3))-1))));
 map(s.listening??{},(k,v)=>index(+k)&&String(+k)===k&&obj(v)&&optional(v.story,bool)&&
   obj(v.words)&&Object.entries(v.words).every(([id,b])=>ids[k].includes(id)&&bool(b)));
 map(s.mistakes??{},(k,v)=>words.has(k)&&obj(v)&&date(v.date)&&int(v.count,100000,1)&&text(v.last,100)&&bool(v.passed)&&['gap','recall'].includes(v.mode));
 map(s.rounds??{},(k,v)=>int(+k,limits.weeks-1)&&String(+k)===k&&obj(v)&&int(v.pos,5)&&int(v.right,5)&&
  optional(v.order,q=>Array.isArray(q)&&q.length===5-v.pos&&new Set(q).size===q.length&&q.every(i=>int(i,4)))&&
  optional(v.misses,q=>obj(q)&&Object.entries(q).every(([i,m])=>/^[0-4]$/.test(i)&&bool(m)))&&
  optional(v.miss,bool)&&optional(v.replay,bool)&&optional(v.done,bool)&&(v.pos<5||v.done));
 map(s.history??{},(k,v)=>/^[a-f\d-]{36}$/.test(k)&&Array.isArray(v)&&v.length===5&&date(v[0])&&
  (v[2]==='week'?int(v[1],limits.weeks-1):words.has(v[1]))&&['recall','gap','retry','week','sentence'].includes(v[2])&&text(v[3],v[2]==='sentence'?500:100)&&bool(v[4]));
 check(optional(s.rate,v=>[.7,.85,1].includes(v))&&optional(s.hideZh,bool)&&optional(s.avatar,v=>int(v,avatarNames.length-1)));
 if(s.race){
  const r=s.race;
  fields(r,'token code name pending end');
  check(text(r.token,64)&&/^[a-f0-9]{64}$/.test(r.token)&&text(r.code,8)&&/^[A-HJ-NP-Z2-9]{8}$/.test(r.code)&&roomNameAllowed(r.name));
  check(Array.isArray(r.pending)&&r.pending.length<=limits.count+limits.weeks);
  for(const e of r.pending){
   fields(e,'type n right date badges review wrote stories');
   check(date(e.date)&&int(e.badges,limits.badges)&&
    (e.type==='week'?int(e.n,limits.weeks,1)&&int(e.right,5):
     e.type==='day'&&int(e.n,limits.count,1)&&int(e.right,6)&&bool(e.review)&&e.wrote===true&&optional(e.stories,v=>int(v,limits.count,1))));
  }
 }
}
// A learning ID is a private bearer credential. Its locator and verifier are
// separate digests. No plaintext ID in Blob paths, data, board or URLs.
export const profilePath=token=>'profile-'+digest('pet-path-v1:'+token);
export async function profileRequest(store,input){
 const {token,op,revision}=input;
 const denied='请检查学习 ID 是否完整。';
 const device=isDevice(token)?openDevice(token):null;
 check(device||text(token,20)&&/^[A-HJ-NP-Z2-9]{20}$/.test(token),denied,403);
 check(op==='profileRead'||op==='profileSave'||op==='profileGuard');
 const key=device?.key||profilePath(token);
 const result=record=>{
  let profile=record.profile;
  if(device&&profile.state.race){
   profile=structuredClone(profile);
   profile.state.race.token='R.'+token;
  }
  return {revision:record.revision,profile,account:reference(key),guarded:!!record.guarded};
 };
 if(op==='profileSave')check(int(revision,Number.MAX_SAFE_INTEGER));
 for(let attempt=0;attempt<5;attempt++){
  const saved=await store.read(key);
  const record=saved?.room;
  let profile=input.profile;
  if(device){
   verifyDevice(device,record);
   check(op!=='profileGuard',denied,403);
   if(op==='profileSave'){
    const old=record.profile;
    check(profile?.name===old.name&&profile?.state?.avatar===old.state.avatar,denied,403);
    if(old.state.race){
     check(profile.state.race?.token==='R.'+token&&profile.state.race.code===old.state.race.code&&profile.state.race.name===old.state.race.name,denied,403);
     profile=structuredClone(profile);
     profile.state.race.token=old.state.race.token;
    }
   }
  }
  const auth=device?record.auth:digest('pet-auth-v1:'+token);
  if(op==='profileSave')validateProfile(profile);
  if(record){
   check(timingSafeEqual(Buffer.from(auth),Buffer.from(record.auth)),denied,403);
   if(op==='profileGuard'){
    check(typeof input.enabled==='boolean');
    if(!!record.guarded===input.enabled)return {guarded:input.enabled};
    try{
     await store.write(key,{...record,guarded:input.enabled,epoch:randomUUID()},saved.version);
     return {guarded:input.enabled};
    }catch(e){if(!e.conflict)throw e;continue;}
   }
   if(op==='profileRead'||revision!==record.revision||JSON.stringify(record.profile)===JSON.stringify(profile))
    return result(record);
   const old=record.profile.state,next=profile.state;
   const completed=new Set(next.writes.map((w,i)=>w.idx??i));
   check(old.writes.every((w,i)=>completed.has(w.idx??i))&&
     Object.keys(old.history||{}).every(k=>Object.hasOwn(next.history||{},k))&&
     Object.keys(old.badges||{}).every(k=>Object.hasOwn(next.badges||{},k))&&
     Object.entries(old.items).every(([k,v])=>next.items[k]?.seen>=v.seen));
  }else check(op==='profileSave'&&revision===0,denied,403);
  const race=profile.state.race,prior=record?.profile.state.race;
  if(race&&(race.code!==prior?.code||race.token!==prior?.token)){
   // On first attachment only. Reads verify the actual saved binding again.
   await linkProfile(store,key,race);
  }
  if(addressOf(profile)!==addressOf(record?.profile))await indexName(store,key,profile);
  try{
   const next={...record,auth,revision:revision+1,profile};
   await store.write(key,next,saved?.version??null);
   return result(next);
  }catch(err){
   if(!err.conflict)throw err;
   await new Promise(r=>setTimeout(r,50+Math.random()*180));
  }
 }
 check(false,'记录已留在设备上，正在重试。',503);
}
