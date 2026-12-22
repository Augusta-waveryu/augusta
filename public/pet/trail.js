import {weekOf} from './month.js';
import {journey,badges,atLimit} from './journey.js';
import {stamp} from './illustrations.js';
const milestones=[
 '<path d="M12 21V10Q12 2 21 3q0 8-9 8M12 16Q2 16 3 7q9 0 9 9M6 21h12"/>',
 '<path d="M4 9a9 9 0 1 1 0 7M3 3v7h7m-1 3 3 3 5-6"/>',
 '<path d="M6 3h12v6q0 6-6 6t-6-6ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10"/>',
 '<path d="M3 20V4l9 3 9-3v16l-9 2ZM12 7v15M6 9l3 1m-3 3 3 1m6-2 2 2 2-4"/>'
];
function medal(i,lesson,milestone){
 return `<span class="medal tone${i%4}">${milestone===undefined?stamp(i,lesson):'<svg aria-hidden="true" viewBox="0 0 24 24">'+milestones[milestone]+'</svg>'}</span>`;
}
export function dashboard(s,lessons,week,expanded,themes){
 const p=journey(s,lessons),all=badges(s,lessons,p);
 const capped=atLimit(s,s.session.date);
 const count=all.filter(b=>b.earned).length;
 return `<div class="routeHead">
 <button class="taskToggle" data-do="expand" aria-expanded="${expanded}" aria-controls="taskList">任务列表 ${expanded?'⌃':'⌄'}</button>
 <button id="collection" data-do="badges"><span class="samples">${[0,2,4].map(i=>medal(i,lessons[i])).join('')}</span>徽章墙 <small>${count} / ${all.length}</small></button>
 <button class="raceOpen" data-do="room">${s.race?'我的房间':'加入小组'}</button>
 <button class="again" data-do="challenge" data-id="${week}">第 ${week+1} 周挑战 ${s.rounds?.[week]?.done?s.rounds[week].right*2+' 分':'→'}</button></div>
 <section id="taskList" ${expanded?'':'hidden'}>
 <div class="weeks">${themes.map((title,i)=>{
  const pending=p.route.filter(n=>weekOf(n.i)===i).reduce((v,n)=>v+n.due,0);
  return `<button data-do="week" data-id="${i}" aria-pressed="${week===i}">第 ${i+1} 周 · ${title}${pending?' · 复习 '+pending:''}</button>`;
 }).join('')}</div>
 <div class="lane" aria-label="本周学习路线">${p.route.filter(n=>weekOf(n.i)===week).map(n=>`
 <button class="node" data-do="node" data-id="${n.i}" data-state="${n.status}" aria-current="${n.active?'step':'false'}">
 <span class="row"><b>DAY ${String(n.i+1).padStart(2,'0')}</b><span>${capped&&!n.done?'明天再读':(n.active&&!n.done?'当前 · ':'')+n.status}</span></span>
 <span class="nodeName">${medal(n.i,lessons[n.i])}${lessons[n.i].titleZh}</span>
 <span class="row"><small>${lessons[n.i].ids.length} 个词</small>${n.due?`<small class="due">复习 ${n.due}</small>`:''}</span>
 <span class="steps">${['听读','词汇','练习','造句'].map((t,j)=>`<span class="${n.steps[j]?'checked':''}">${t}</span>`).join('')}</span>
 </button>`).join('')}</div>
 <div class="row taskLabel"><b>${s.session.ids.length?'《'+lessons[s.session.idx].titleZh+'》':'等新故事时，读读旧故事吧'} · ${p.pending?'待复习 '+p.pending:s.session.extra||s.session.priorReview?'今天的任务已完成':p.reviews&&s.session.queue.length>s.session.ids.length?'复习完成':'今天没有到期复习'}</b><small>已读 ${s.next} / ${lessons.length} 篇</small></div>
 </section>`;
}
export function wall(s,lessons){
 const all=badges(s,lessons);
 return `<div class="row"><h2>徽章墙　${all.filter(b=>b.earned).length} / ${all.length}</h2><button class="plain" data-do="closeWall">返回</button></div>
 <p ${s.next?'hidden':''}>听故事、跟读词汇、完成练习和造句，再提交自评，就能收下故事里的纪念章。</p>
 <small ${Object.hasOwn(s.badges,'five')?'hidden':''}>每个到期词答对并提交，算一次复习。错题本再练不重复计数。</small>
 <div class="row postcard" ${s.next?'':'hidden'}><span id="cardText">我在 PET 晨读完成了 ${s.next} 篇故事，收集了 ${all.filter(b=>b.earned).length} 枚徽章。一起读下一篇吧！</span>
 <button class="plain" data-do="copyCard">复制加油卡</button></div>
 <div class="badges">${all.map((b,i)=>`<div class="award ${b.earned?'won':''}">${medal(i,lessons[i],i<lessons.length?undefined:i-lessons.length)}<b>${b.name}</b><small>${b.rule}</small><small>${b.earned?'✓ 已获得':b.left}</small></div>`).join('')}</div>`;
}
