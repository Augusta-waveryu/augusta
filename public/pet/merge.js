import {collect} from './journey.js';
import {openDay} from './core.js';
export const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const copy=v=>structuredClone(v);
const maps=(left={},right={},resolve)=>Object.fromEntries(
 [...new Set([...Object.keys(left),...Object.keys(right)])].map(k=>
  [k,!left[k]?right[k]:!right[k]?left[k]:resolve(left[k],right[k],k)]));
const prefer=(base,local,remote)=>same(base,local)?remote:local;
function mergeRace(base,local,remote){
 if(!local||!remote||local.token!==remote.token)return prefer(base,local,remote);
 // An event acknowledged by either device need not be sent again.
 const key=e=>e.type+e.n;
 const before=new Set((base?.pending||[]).map(key));
 const a=new Map(local.pending.map(e=>[key(e),e])),b=new Map(remote.pending.map(e=>[key(e),e]));
 const pending=[...new Map([...a,...b])].filter(([k])=>!before.has(k)||a.has(k)&&b.has(k)).map(([,e])=>e);
 return {...remote,pending};
}
function mergeSession(base,left,right,completed){
 if(same(left,base))return right;
 if(same(right,base))return left;
 const score=a=>{
  if(!a||a.idx!==null&&completed.has(a.idx)&&a.stage!=='done')return -1;
  return a.date*100000+(a.extra?40000:0)+['rest','read','quiz','write','rate','done'].indexOf(a.stage)*5000+
    a.pos*2+Number(!!a.solved);
 };
 const [best,other]=score(left)>=score(right)?[left,right]:[right,left];
 if(score(best)<0)return null;
 if(!other||best.date!==other.date||best.idx!==other.idx||best.stage==='done')return best;
 const a={...best,missed:{...other.missed,...best.missed},again:{...other.again,...best.again}};
 if(!a.draft&&other.draft){a.draft=other.draft;a.choice=other.choice;a.composed=other.composed;}
 return a;
}
function errors(history={}){
 const totals={};
 for(const [,id,mode,,ok] of Object.values(history))if(!ok&&mode!=='week')totals[id]=(totals[id]||0)+1;
 return totals;
}
// Three-way rebase. Retain submitted attempts, including alternative sentences,
// even when both devices completed the same lesson before either came online.
export function mergeProfiles(base,local,remote,lessons,date){
 if(same(local,remote)||same(base,remote))return local;
 if(same(base,local))return remote;
 const a=local.state,b=remote.state,old=base?.state||{};
 const s=copy(b);
 for(const k of ['rate','hideZh','avatar','race']){
  const value=k==='race'?mergeRace(old.race,a.race,b.race):prefer(old[k],a[k],b[k]);
  if(value===undefined)delete s[k];else s[k]=value;
 }
 const done=new Map();
 for(const state of [b,a])state.writes.forEach((entry,i)=>{
  const idx=entry.idx??i;
  if(!done.has(idx))done.set(idx,{...entry,idx});
 });
 s.writes=[...done.values()];s.next=s.writes.length;
 s.history={...b.history,...a.history};
 s.activity=maps(a.activity,b.activity,(x,y)=>Math.max(x,y));
 s.reviewed=maps(a.reviewed,b.reviewed,(x,y)=>[...new Set([...x,...y])]);
 s.badges=maps(a.badges,b.badges,(x,y)=>Math.min(x,y));
 s.items=maps(a.items,b.items,(x,y)=>x.seen!==y.seen?x.seen>y.seen?x:y:
  x.start>y.start||x.start===y.start&&x.again?x:y);
 s.listening=maps(a.listening,b.listening,(x,y)=>({story:!!(x.story||y.story),words:{...x.words,...y.words}}));
 const ea=errors(a.history),eb=errors(b.history),all=errors(s.history);
 s.mistakes=maps(a.mistakes,b.mistakes,(x,y,k)=>{
  const latest=same(x,old.mistakes?.[k])||y.date>x.date?y:x;
  const count=Math.max(x.count-(ea[k]||0),y.count-(eb[k]||0))+(all[k]||0);
  return {...latest,count};
 });
 s.rounds=maps(a.rounds,b.rounds,(x,y)=>x.done&&y.done?y:x.done||!y.done&&x.pos>=y.pos?x:y);
 s.session=mergeSession(old.session,a.session,b.session,done);
 if(s.session?.idx!=null&&s.session.stage!=='done'&&done.has(s.session.idx))s.session=null;
 openDay(s,lessons,date);
 collect(s,lessons,date);
 return {name:prefer(base?.name,local.name,remote.name),state:s};
}
