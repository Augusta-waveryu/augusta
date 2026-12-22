import {linkedState} from './pet-links.js';
import words from '../public/pet/words.json' with {type:'json'};

const vocabulary=new Map(words.map(([id,en,zh])=>[id,{en,zh}]));
const sum=(rows,key)=>rows.reduce((n,row)=>n+row[key],0);
const ratio=(n,total)=>total?n/total:null;
function distribution(rows,key,edges){
 return edges.map((min,i)=>({
  min,max:edges[i+1]?edges[i+1]-1:null,
  count:rows.filter(r=>r[key]>=min&&r[key]<(edges[i+1]??Infinity)).length
 }));
}
// Match the child's task list: a solved word is no longer pending even before
// the final self-assessment. Keep the first session's reviews through lesson two.
function review(s,date){
 const done=new Set(s.reviewed?.[date]||[]);
 const a=s.session;
 if(a?.date===date){
  for(const id of a.queue.slice(0,a.pos+Number(!!a.solved)))if(!a.ids.includes(id))done.add(id);
 }
 const pending=Object.entries(s.items).filter(([id,item])=>item.due!==null&&item.due<=date&&!done.has(id));
 return {done:done.size,due:pending.length};
}
export async function analytics(store,code,room,date,board){
 const monday=date-(date+3)%7;
 const trend=Array.from({length:14},(_,i)=>({date:date-13+i,active:0,stories:0}));
 const wrong=new Map(),rows=[];
 let synced=0,reviewed=0,pending=0,legacyMisses=0;
 // Limit storage fan-out, and only read the authenticated room's own pointers.
 for(let start=0;start<room.members.length;start+=6){
  const members=room.members.slice(start,start+6);
  const states=await Promise.all(members.map(m=>linkedState(store,code,m.auth)));
  members.forEach((m,i)=>{
   const s=states[i],b=board.members[start+i];
   const days=new Set(),since=m.joined??room.start;
   const within=d=>d>=since&&d<=date;
   let right=0,attempts=0,due=null,last=null;
   const mark=d=>{if(within(d)){days.add(d);last=Math.max(last??d,d);}};
   for(const e of Object.values(m.events)){
    if(!within(e.date))continue;
    mark(e.date);
    const point=trend[e.date-date+13];
    if(point&&e.key.startsWith('d'))point.stories++;
   }
   if(s){
    synced++;
    for(const d of Object.keys(s.activity||{}))mark(+d);
    for(const w of s.writes)mark(w.date);
    for(const d of Object.keys(s.reviewed||{}))mark(+d);
    const datedErrors=new Set();
    function countMiss(id){
     if(!wrong.has(id))wrong.set(id,{...vocabulary.get(id),misses:0,children:new Set()});
     const word=wrong.get(id);
     word.misses++;word.children.add(start+i);
    }
    for(const [d,id,mode,,ok] of Object.values(s.history||{})){
     if(!within(d))continue;
     mark(d);
     if(!ok&&mode!=='week')datedErrors.add(id+':'+d);
     if(mode!=='recall'&&mode!=='gap')continue;
     attempts++;
     if(ok){right++;continue;}
     if(vocabulary.has(id))countMiss(id);
    }
    // Legacy notebooks only date the latest miss. Never attribute the whole
    // lifetime counter to this room, or invent a denominator for accuracy.
    for(const [id,error] of Object.entries(s.mistakes||{})){
     if(!within(error.date)||datedErrors.has(id+':'+error.date)||!vocabulary.has(id))continue;
     mark(error.date);countMiss(id);legacyMisses++;
    }
    const reviews=review(s,date);
    due=reviews.due;reviewed+=reviews.done;pending+=due;
   }
   for(const point of trend)if(days.has(point.date))point.active++;
   rows.push({name:b.name,days:b.days,stories:b.stories,badges:b.badges,total:b.total,
    right,attempts,due,last,at:s?.activity?.[last]??null});
  });
 }
 const n=rows.length,stories=sum(rows,'stories');
 const challenges=Array.from({length:board.members[0]?.challenges.length||0},(_,i)=>{
  const scores=board.members.map(m=>m.challenges[i]).filter(v=>v!==null);
  return {week:i+1,participants:scores.length,mean:ratio(scores.reduce((a,b)=>a+b,0),scores.length)};
 });
 const mistakes=[...wrong.values()].map(w=>({...w,children:w.children.size}))
  .sort((a,b)=>b.misses-a.misses||b.children-a.children||a.en.localeCompare(b.en)).slice(0,8);
 return {date,children:n,synced,activeToday:trend.at(-1).active,activeWeek:rows.filter(r=>r.last>=monday&&r.last!==null).length,
  stories,lessons:board.lessonCount,meanDays:ratio(sum(rows,'days'),n),progress:ratio(stories,n*board.lessonCount),
  badges:sum(rows,'badges'),today:distribution(board.members,'today',[0,1,11,21,31]),
  week:distribution(board.members,'week',[0,1,31,61,101,151]),
  right:sum(rows,'right'),attempts:sum(rows,'attempts'),pending,reviewed,
  challenges,mistakes,legacyMisses,trend,rows};
}
