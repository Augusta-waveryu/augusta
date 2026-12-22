import {dailyLimit} from './month.js';
// Completed legacy stories used the same final submission and already count.
// Legacy records have no playback history. Never infer playback for unfinished work.
export function initJourney(s){
  s.listening??={};
  s.badges??={};
  const a=s.session;
  if(a && a.stage==='rate' && a.ids.length && a.composed===undefined)a.composed=true;
}
export function heard(s,index,id){
  const log=s.listening[index]??={words:{}};
  if(id)log.words[id]=true;
  else log.story=true;
}
export const groupOf=(a,id)=>!a.ids.includes(id)?'review':a.ids.indexOf(id)%2?'gap':'recall';
function answers(a){
  return new Set(a.queue.slice(0,a.pos+(a.solved?1:0)));
}
export function focusGroup(a,group){
  if(a.stage==='done'||a.stage==='rest')return;
  const start=a.pos;
  const remaining=a.queue.slice(start);
  const k=remaining.findIndex(id=>groupOf(a,id)===group);
  if(k<0)return;
  if(k>0){
    const old=a.queue[start];
    if(a.solved){a.pos++;remaining.shift();}
    else{
      a.drafts??={};
      a.drafts[old]={typed:a.typed||'',hint:!!a.hint};
    }
    const next=remaining.find(id=>groupOf(a,id)===group);
    a.queue.splice(a.pos,remaining.length,next,...remaining.filter(id=>id!==next));
    resumeQuestion(a);
  }
  a.stage='quiz';
}
export function resumeQuestion(a){
  const id=a.queue[a.pos];
  a.typed=a.drafts?.[id]?.typed||'';
  a.hint=!!a.drafts?.[id]?.hint;
  a.solved=false;
}
const count=(ids,predicate)=>ids.filter(predicate).length;
// Before optional lessons, completion order was exactly the catalogue order.
export function completedOrder(s){
  return Array.from({length:s.next},(_,i)=>s.writes[i]?.idx??i);
}
export function readToday(s,date){
  return completedOrder(s).filter((_,i)=>s.writes[i]?.date===date);
}
export function atLimit(s,date){
  return readToday(s,date).length>=dailyLimit;
}
export function firstUnread(s,lessons){
  const done=new Set(completedOrder(s));
  return lessons.findIndex((_,i)=>!done.has(i));
}
export function journey(s,lessons){
  const finished=new Set(completedOrder(s));
  const a=s.session,complete=a.stage==='done'||a.stage==='rest';
  const solved=answers(a);
  const due=a.queue.filter(k=>!a.ids.includes(k));
  const pending=due.filter(k=>!solved.has(k));
  const route=lessons.map((lesson,i)=>{
    const done=finished.has(i),active=a.idx===i,log=s.listening[i];
    const ids=lesson.ids;
    const listened=done||!!log?.story;
    const spoken=done?ids.length:count(ids,k=>log?.words[k]);
    const right=done?ids.length:active?count(ids,k=>solved.has(k)):0;
    const wrote=done||active&&!!a.composed;
    const steps=[listened,spoken===ids.length,right===ids.length,wrote];
    const started=listened||spoken>0||right>0||wrote||active&&(a.stage!=='read'||a.started);
    return {i,active,done,steps,spoken,right,due:count(ids,k=>pending.includes(k)),
      status:done?'已完成':started?'进行中':'未开始'};
  });
  const tasks=[];
  function add(key,title,rule,n,total,started=false){
    const done=n===total;
    tasks.push({key,title,rule,n,total,done,status:!total?'无需复习':done?'已完成':n||started?'进行中':'未开始'});
  }
  if(a.ids.length){
    const node=route[a.idx];
    add('story','听读故事','听完一篇故事',+node.steps[0],1,a.started);
    add('words','跟读目标词','听完每个发音',node.spoken,a.ids.length);
    for(const key of ['recall','gap']){
      const ids=a.ids.filter(id=>groupOf(a,id)===key);
      add(key,key==='recall'?'看中文写英文':'短文填空','全部答对',count(ids,k=>solved.has(k)),ids.length,
        a.stage==='quiz'&&ids.includes(a.queue[a.pos]));
    }
    add('write','我的造句','用目标词写一句',+node.steps[3],1,a.stage==='write'||a.draft);
  }
  add('review','到期复习',due.length?'答对到期词':'今天没有到期复习',due.length-pending.length,due.length,
    a.stage==='quiz'&&due.includes(a.queue[a.pos]));
  const required=tasks.filter(t=>t.total);
  const ready=required.every(t=>t.done);
  const percent=complete?100:Math.floor(100*required.reduce((v,t)=>v+t.n/t.total,0)/(required.length+1));
  const reviews=Object.values(s.items).reduce((sum,item)=>sum+Math.max(0,(item.seen||1)-1),0);
  return {tasks,route,ready,percent,complete,pending:pending.length,reviews,
    count:required.filter(t=>t.done).length,total:required.length};
}
export function badges(s,lessons,progress=journey(s,lessons)){
  const names=['寻钥侦探','魔术新星','小鸭领跑员','月光收藏家','月球工程师','小鼠守护者','海边寻宝家',
   '翻谱小助手','纸城建筑师','午间主播','故事编剧','慢骑高手','蚂蚁摄影师','书架侦探',
   '列车观察员','蓝门向导','巨靴裁缝','暖汤大厨','明信片信使','露营达人','换票搭档',
   '夜间观察员','树荫设计师','微笑收藏家','沙滩策展人','雪地追踪员','红伞发明家','手势队长','护鲸使者','未来写信人'];
  const list=lessons.map((l,i)=>{
    const node=progress.route[i];
    const missing=['听读','词汇','练习','造句'].filter((_,j)=>!node.steps[j]);
    if(node.active&&progress.pending)missing.push('复习');
    return {id:'day'+(i+1),name:names[i]||l.badge||l.titleZh,eligible:node.done,rule:'完成第 '+(i+1)+' 天《'+l.titleZh+'》',
      left:missing.length?'还差'+missing.join('、'):'还差提交自评'};
  });
  for(const [id,name,rule,target,value,unit] of [
    ['three','晨读新芽','完成 3 篇故事',3,s.next,'篇'],
    ['five','复习能手','提交 5 个到期词',5,progress.reviews,'个词'],
    ['week','七日探险家','完成首周 7 篇故事',7,count(progress.route.slice(0,7),n=>n.done),'篇'],
    ['month','晨读领航员','完成 30 篇故事',30,s.next,'篇']
  ])list.push({id,name,rule,eligible:value>=target,left:'还差 '+Math.max(0,target-value)+' '+unit});
  return list.map(b=>({...b,earned:Object.hasOwn(s.badges,b.id)}));
}
export function collect(s,lessons,today){
  const earned=badges(s,lessons).filter(b=>b.eligible&&!b.earned);
  for(const b of earned)s.badges[b.id]=today;
  return earned;
}
