import {journey,atLimit,firstUnread,completedOrder,initJourney,resumeQuestion} from './journey.js';
export const offsets=[1,2,4,7,14];
export const key='pet.morning.v1';
export function day(date=new Date()){
  return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
}
export function normalize(s){
  return s.normalize('NFKC').toLowerCase().replace(/[‘’]/g,"'").trim().replace(/[.!?。！？,，]+$/,'').trim().replace(/\s+/g,' ');
}
export function correct(input,expected){
  return !!normalize(input) && normalize(input)===normalize(expected);
}
export function prepare(rows,lessons){
  const words=new Map(rows.map(([id,en,zh,group,hot,page])=>[id,{id,en,zh,group,hot,page}]));
  for(const w of words.values())if(w.id.startsWith('p')&&!w.zh.startsWith('phr.'))w.zh='phr. '+w.zh;
  for(const lesson of lessons){
    lesson.ids=[];
    lesson.sentences=lesson.lines.map(line=>line.replace(/\[([\w-]+)\]/g,(_,id)=>{
      lesson.ids.push(id);
      return words.get(id).en;
    }));
    lesson.lines.forEach((line,i)=>{
      for(const id of lesson.ids){
        if(!line.includes('['+id+']'))continue;
        const word=words.get(id);
        word.example=lesson.sentences[i];
        word.exampleZh=lesson.zh?.[i];
        word.blank=line.replace('['+id+']','_____').replace(/\[([\w-]+)\]/g,(_,k)=>words.get(k).en);
      }
    });
  }
  return words;
}
export function fresh(){return {next:0,items:{},session:null,writes:[]};}
export function read(storage,slot=key){
  const s=JSON.parse(storage.getItem(slot)||'null');
  return s||fresh();
}
export function save(storage,s,slot=key){storage.setItem(slot,JSON.stringify(s));}
// Absolute local calendar days, not repeated intervals. A missed word restarts tomorrow.
export function schedule(item,today,again){
  const start=(!item||again)?today:item.start;
  const due=offsets.map(n=>start+n).find(d=>d>today)??null;
  return {start,due,again,seen:(item?.seen||0)+1};
}
function session(today,idx,ids,due,priorReview=false){
  return {date:today,idx,ids,priorReview,queue:[...due,...ids],pos:0,again:{},draft:'',choice:ids[0]||due[0],
    composed:false,stage:ids.length?'read':due.length?'quiz':'rest'};
}
// A completed day stays complete until the reader explicitly opts in.
export function startExtra(s,lessons,today,idx=firstUnread(s,lessons)){
  const a=s.session;
  if(a?.date!==today||a.stage!=='done'||a.idx===null||a.extra||atLimit(s,today)||
    !Number.isInteger(idx)||!lessons[idx]||completedOrder(s).includes(idx))return false;
  s.session={...session(today,idx,lessons[idx].ids,[]),extra:true};
  return true;
}
export function openDay(s,lessons,today){
  initJourney(s);
  let a=s.session;
  // A newly published story can replace a review-only rest screen, but never
  // overwrite a draft or allow a second scored story on the same calendar day.
  const appended=a?.idx===null&&s.next<lessons.length;
  const reviewDone=appended&&a.stage==='done'&&a.date===today;
  if(a?.date===today&&!(appended&&(a.stage==='rest'||reviewDone)))return a;
  const due=Object.keys(s.items).filter(k=>s.items[k].due!==null && s.items[k].due<=today)
    .sort((x,y)=>s.items[x].due-s.items[y].due);
  // Resume a partly completed story across midnight. Insert newly due words before rating.
  if(a && a.stage!=='done' && a.stage!=='rest'){
    a.date=today;
    delete a.extra;delete a.paused;
    const added=due.filter(id=>!a.queue.includes(id));
    a.queue.push(...added);
    if(added.length && ['write','rate'].includes(a.stage))a.stage='quiz';
    return a;
  }
  const idx=firstUnread(s,lessons);
  return s.session=session(today,idx<0?null:idx,lessons[idx]?.ids||[],due,reviewDone&&a.queue.length>0);
}
export function kind(s,id,words){
  const a=s.session,i=a.ids.indexOf(id);
  const odd=i<0 ? s.items[id].seen%2 : i%2;
  return odd && words.get(id).blank?'gap':'recall';
}
export function advance(a){
  if(a.stage!=='quiz')return;
  a.pos++;
  resumeQuestion(a);
  if(a.pos===a.queue.length)a.stage=a.ids.length&&!a.composed?'write':'rate';
}
export function finish(s,today,lessons){
  const a=s.session;
  if(a.idx!==null&&atLimit(s,today))return false;
  if(a.stage!=='rate' || a.pos!==a.queue.length || !journey(s,lessons).ready)return false;
  const reviews=a.queue.filter(id=>!a.ids.includes(id));
  if(reviews.length)(s.reviewed??={})[today]=[...new Set([...(s.reviewed[today]||[]),...reviews])];
  for(const id of a.queue)s.items[id]=schedule(s.items[id],today,!!a.again[id]);
  if(a.idx!==null){
    s.writes[s.next]={idx:a.idx,date:today,id:a.choice,text:a.oral?'':a.draft.trim()};
    s.next++;
  }
  a.stage='done';
  return true;
}
