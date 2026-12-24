import {checkCloud,cooldown} from './availability.js';
import {read,save,day} from './core.js';
import {progressKey,roster,rosterKey} from './profiles.js';
import {mergeProfiles,same} from './merge.js';

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const newID=()=>Array.from(crypto.getRandomValues(new Uint8Array(20)),v=>alphabet[v%32]).join('');
export const formatID=id=>id.match(/.{5}/g).join('-');
export const parseID=text=>text.toUpperCase().replace(/[\s-]/g,'');
const metaKey=id=>'pet.sync.v1.'+id;
const metadata=id=>JSON.parse(localStorage.getItem(metaKey(id))||'null');
const setMeta=(id,value)=>localStorage.setItem(metaKey(id),JSON.stringify(value));
export const meaningful=({name,state:s})=>!!(name||s.next||s.race||s.session?.started||s.session?.stage==='quiz'||
 Object.keys(s.listening||{}).length||Object.keys(s.rounds||{}).length||Object.keys(s.mistakes||{}).length);
function snapshot(id){
 const state=read(localStorage,progressKey(id));
 if(state.race?.host)delete state.race;
 return {name:roster(localStorage).people.find(p=>p.id===id)?.name||'',state};
}
async function request(body){
 checkCloud();
 const raw=JSON.stringify(body);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
 try{
  const res=await fetch('/api/pet',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
   signal:controller.signal,keepalive:raw.length<18000,body:raw});
  checkCloud(res);
  if(!res.ok)throw Object.assign(Error('同步暂未完成'),{status:res.status});
  return await res.json();
 }finally{clearTimeout(timer);}
}
export function cloudProfiles(catalog,onChange,onStatus){
 const jobs=new Map();
 function job(id){
  if(!jobs.has(id))jobs.set(id,{delay:1000});
  return jobs.get(id);
 }
 function status(id,text){
  job(id).message=text;
  onStatus(id,text);
 }
 function bind(id){
  let meta=metadata(id);
  if(!meta){
   meta={token:newID(),revision:0,base:null};
   setMeta(id,meta);
  }
  return meta;
 }
 function apply(id,profile){
  const g=roster(localStorage),person=g.people.find(p=>p.id===id);
  if(person.name!==profile.name){
   person.name=profile.name;
   localStorage.setItem(rosterKey,JSON.stringify(g));
  }
  save(localStorage,profile.state,progressKey(id));
  onChange(id,g);
 }
 async function exchange(id){
  for(let i=0;i<6;i++){
   const meta=metadata(id);
   if(!meta)return;
   const {token,revision,base}=meta,before=snapshot(id);
   const dirty=!same(before,base);
   const reply=await request(dirty?{op:'profileSave',token,revision,profile:before}:{op:'profileRead',token});
   if(metadata(id)?.token!==token)return;
   if(reply.revision<revision)continue;
   // Include edits made while the request was in flight. A lost acknowledgement
   // returns the already-committed snapshot, never an extra append.
   const current=snapshot(id);
   const merged=same(reply.profile,before)?current:mergeProfiles(base,current,reply.profile,catalog(),day());
   // A first join exchanges the temporary room token for a device-bound one.
   if(token.startsWith('D1.')&&reply.profile.state.race&&merged.state.race?.code===reply.profile.state.race.code&&merged.state.race.token!==reply.profile.state.race.token){
    const masked=structuredClone(merged);
    masked.state.race.token=reply.profile.state.race.token;
    apply(id,masked);
   }else if(!same(current,merged))apply(id,merged);
   setMeta(id,{token,revision:reply.revision,base:reply.profile,account:reply.account,guarded:reply.guarded});
   if(same(snapshot(id),reply.profile))return;
  }
  throw Error('稍后继续同步');
 }
 function flush(id){
  const j=job(id);
  clearTimeout(j.timer);
  if(j.running)return j.running;
  if(!metadata(id))return;
  status(id,'正在同步…');
  const work=()=>exchange(id);
  j.running=(navigator.locks?navigator.locks.request(metaKey(id),work):work()).then(()=>{
   status(id,'已同步');j.delay=1000;
  }).catch(e=>{
   status(id,[400,403,413].includes(e.status)?'同步未完成，请保留这台设备上的记录。':'进度已保存，联网后自动同步。');
   if(![400,403,413].includes(e.status)){
    j.delay=Math.min(600000,j.delay*2);
    j.timer=setTimeout(()=>flush(id),Math.max(e.retryAfter||0,j.delay)+500);
   }
  }).finally(()=>{j.running=null;});
  return j.running;
 }
 function schedule(id,immediate=false){
  const data=snapshot(id);
  if(!metadata(id)&&!meaningful(data))return;
  const meta=bind(id),j=job(id);
  if(immediate)return flush(id);
  if(same(data,meta.base))return;
  if(cooldown()){
   status(id,'已保存在本机，等待同步');
   clearTimeout(j.timer);j.timer=setTimeout(()=>flush(id),cooldown()+500);
   return;
  }
  status(id,'等待同步…');
  clearTimeout(j.timer);
  j.timer=setTimeout(()=>flush(id),5000);
 }
 async function restore(text){
  return loadToken(parseID(text),false);
 }
 async function loadToken(token,device){

  if(!device&&!/^[A-HJ-NP-Z2-9]{20}$/.test(token))throw Error('学习 ID 一共 20 位，请再检查一下。');
  let reply;
  try{reply=await request({op:'profileRead',token});}
  catch(e){throw Error(e.status===403?'没找到这个学习 ID，请检查后再试。':'暂时无法连接，请稍后再试。');}
  const g=roster(localStorage);
  // Forget a stale local selector only when its previously synced, empty
  // namesake was deleted on the server. Never discard work or another live ID.
  let vacant;
  for(const candidate of [...g.people]){
   const meta=metadata(candidate.id);
   if(!meta?.revision||meta.token===token||candidate.name!==reply.profile.name)continue;
   const blank=()=>{const snap=snapshot(candidate.id);return same(snap,meta.base)&&!meaningful({...snap,name:''})&&!snap.state.session?.draft&&!snap.state.session?.typed;};
   if(!blank())continue;
   try{await request({op:'profileRead',token:meta.token});}
   catch(e){if(e.status===403&&blank()&&g.people.length===1){
    const j=job(candidate.id);clearTimeout(j.timer);
    vacant=candidate;
   }}
  }
  let person=g.people.find(p=>metadata(p.id)?.token===token);
  const previous=g.people.find(p=>reply.account&&metadata(p.id)?.account===reply.account);
  if(!person&&previous&&device&&!metadata(previous.id).token.startsWith('D1.'))person=previous;
  if(person){
   await flush(person.id);
   const current=roster(localStorage);current.active=person.id;
   localStorage.setItem(rosterKey,JSON.stringify(current));return current;
  }
  // Keep all other children's saved progress, even if a nickname matches.
  if(previous){
   const meta=metadata(previous.id);
   const current=snapshot(previous.id);
   if(!same(current,meta.base)){
    const merged=mergeProfiles(meta.base,current,reply.profile,catalog(),day());
    if(reply.profile.state.race&&merged.state.race)merged.state.race.token=reply.profile.state.race.token;
    save(localStorage,merged.state,progressKey(previous.id));
   }else save(localStorage,reply.profile.state,progressKey(previous.id));
   previous.name=reply.profile.name;g.active=previous.id;
   setMeta(previous.id,{token,revision:reply.revision,base:reply.profile,account:reply.account,guarded:reply.guarded});
   localStorage.setItem(rosterKey,JSON.stringify(g));return g;
  }
  person=vacant||g.people.find(p=>!metadata(p.id)&&!meaningful(snapshot(p.id)));
  if(!person){person={id:crypto.randomUUID()};g.people.push(person);}
  person.name=reply.profile.name;g.active=person.id;
  save(localStorage,reply.profile.state,progressKey(person.id));
  setMeta(person.id,{token,revision:reply.revision,base:reply.profile,account:reply.account,guarded:reply.guarded});
  localStorage.setItem(rosterKey,JSON.stringify(g));
  return g;
 }
 async function transfer(body){
  try{return await request(body);}
  catch(e){
   if(e.retryAfter)throw Error('暂时不能换设备，请先在原设备继续学习。');
   if(e.status===429)throw Error('试得有点多，请等几分钟再试。');
   if(e.status===403)throw Error(body.op.startsWith('nickname')?'请检查小名和头像。开启了换机保护的同学请用备用方式。':'请核对小名、头像和换机码。过期后请在原设备重新生成。');
   throw Error('暂时无法换机，请检查网络或使用备用学习 ID。');
  }
 }
 async function issue(id){
  await flush(id);
  const meta=metadata(id);
  if(!meta?.revision||!same(snapshot(id),meta.base))throw Error('请先点「立即同步」，同步成功后再试。');
  return transfer({op:'transferIssue',token:meta.token});
 }
 async function guard(id,enabled){
  const meta=metadata(id);
  const result=await transfer({op:'profileGuard',token:meta.token,enabled});
  setMeta(id,{...metadata(id),guarded:result.guarded});
  return result.guarded;
 }
 const preview=fields=>transfer({...fields,op:fields.pin?'transferPreview':'nicknameFind'});
 async function claim(fields){
  const result=await transfer({...fields,op:fields.pin?'transferClaim':'nicknameClaim'});
  return loadToken(result.token,!fields.pin);
 }
 function savePending(id){
  const meta=metadata(id);
  if(meta&&!same(snapshot(id),meta.base))return schedule(id,true);
 }
 return {schedule,savePending,flush,restore,issue,preview,claim,guard,
  limited:id=>!!metadata(id)?.token.startsWith('D1.'),guarded:id=>!!metadata(id)?.guarded,ensure:id=>bind(id).token,id:id=>metadata(id)?.token,
  message:id=>job(id).message||'等待同步…'};
}
