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
 const raw=JSON.stringify(body);
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),18000);
 try{
  const res=await fetch('/api/pet',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
   signal:controller.signal,keepalive:raw.length<18000,body:raw});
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
   if(!same(current,merged))apply(id,merged);
   setMeta(id,{token,revision:reply.revision,base:reply.profile});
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
   j.timer=setTimeout(()=>flush(id),j.delay=Math.min(60000,j.delay*2));
  }).finally(()=>{j.running=null;});
  return j.running;
 }
 function schedule(id,immediate=false){
  const data=snapshot(id);
  if(!metadata(id)&&!meaningful(data))return;
  const meta=bind(id),j=job(id);
  if(immediate)return flush(id);
  if(same(data,meta.base))return;
  status(id,'等待同步…');
  clearTimeout(j.timer);
  j.timer=setTimeout(()=>flush(id),650);
 }
 async function restore(text){
  const token=parseID(text);
  if(!/^[A-HJ-NP-Z2-9]{20}$/.test(token))throw Error('学习 ID 一共 20 位，请再检查一下。');
  let reply;
  try{reply=await request({op:'profileRead',token});}
  catch(e){throw Error(e.status===403?'没找到这个学习 ID，请检查后再试。':'暂时无法连接，请稍后再试。');}
  const g=roster(localStorage);
  let person=g.people.find(p=>metadata(p.id)?.token===token);
  if(person){
   await flush(person.id);
   const current=roster(localStorage);current.active=person.id;
   localStorage.setItem(rosterKey,JSON.stringify(current));return current;
  }
  // Keep all other children's saved progress, even if a nickname matches.
  person=g.people.find(p=>!metadata(p.id)&&!meaningful(snapshot(p.id)));
  if(!person){person={id:crypto.randomUUID()};g.people.push(person);}
  person.name=reply.profile.name;g.active=person.id;
  save(localStorage,reply.profile.state,progressKey(person.id));
  setMeta(person.id,{token,revision:reply.revision,base:reply.profile});
  localStorage.setItem(rosterKey,JSON.stringify(g));
  return g;
 }
 return {schedule,flush,restore,ensure:id=>bind(id).token,id:id=>metadata(id)?.token,
  message:id=>job(id).message||'等待同步…'};
}
