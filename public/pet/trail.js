import {challengeScore} from './challenge-score.js';
import {weekOf} from './month.js';
import {journey,badges,completedOrder,readToday} from './journey.js';
import {stamp} from './illustrations.js';
const lockIcon='<svg class="lock" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>';
const milestones=[
 '<path d="M12 21V10Q12 2 21 3q0 8-9 8M12 16Q2 16 3 7q9 0 9 9M6 21h12"/>',
 '<path d="M4 9a9 9 0 1 1 0 7M3 3v7h7m-1 3 3 3 5-6"/>',
 '<path d="M6 3h12v6q0 6-6 6t-6-6ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10"/>',
 '<path d="M3 20V4l9 3 9-3v16l-9 2ZM12 7v15M6 9l3 1m-3 3 3 1m6-2 2 2 2-4"/>'
];
function medal(i,lesson,milestone){
 return `<span class="medal tone${i%4}">${milestone===undefined?stamp(i,lesson):'<svg aria-hidden="true" viewBox="0 0 24 24">'+milestones[milestone]+'</svg>'}</span>`;
}
export const when=d=>Number.isInteger(d)?new Date(d*86400000).toISOString().slice(0,10).replace(/-/g,'/'):'日期未记录';
export function streak(s,date){
 const dates=new Set(s.writes.map(w=>w.date));
 let end=date-Number(!dates.has(date)),n=0;
 while(dates.has(end-n))n++;
 return n;
}
export const unlocked=(s,w)=>completedOrder(s).some(i=>weekOf(i)===w);
export const weekName=w=>'第 '+(w+1)+' 周'+(w===3?'＋冲刺':'');
export function dashboard(s,lessons,week,expanded,themes,encourage=false){
 const p=journey(s,lessons),all=badges(s,lessons,p),d=s.session.date;
 const count=all.filter(b=>b.earned).length,group=p.route.filter(n=>weekOf(n.i)===week);
 const today=readToday(s,d),open=unlocked(s,week),order=completedOrder(s);
 const dates=new Map(order.map((i,j)=>[i,s.writes[j]?.date]));
 return `<div class="readerDay"><div><strong>${when(d).slice(5)} 周${'日一二三四五六'[new Date(d*86400000).getUTCDay()]}</strong>　${streak(s,d)?'连续阅读 '+streak(s,d)+' 天':'读完故事就能打卡'}<small>${today.length?'今天新完成 '+today.length+' 篇':'每篇约 10 分钟'}${p.pending?' · 今天待复习 '+p.pending+' 个旧词':''}</small></div>
 <div>累计已读 ${s.next} / ${lessons.length} 篇<progress aria-label="累计阅读进度" max="${lessons.length}" value="${s.next}"></progress></div></div>
 <div class="routeHead">
 <button class="taskToggle" data-do="expand" aria-expanded="${expanded}" aria-controls="taskList">任务列表 ${expanded?'⌃':'⌄'}</button>
 <details id="motivation" ${encourage?'open':''}><summary>激励 · 徽章与房间</summary><div>
 <button id="collection" data-do="badges">徽章墙 · 已获 ${count} / ${all.length} 枚</button>
 <button class="raceOpen" data-do="room">${s.race?'我的房间':'加入小组'}</button></div></details>
 <button class="again" data-do="challenge" data-id="${week}" ${open?'':'disabled'}>第 ${week+1} 周挑战 ${!open?lockIcon+' 先读本周一篇':s.rounds?.[week]?.done?challengeScore(s.rounds[week].right)+' 榜单分':'→'}</button></div>
 <section id="taskList" ${expanded?'':'hidden'}>
 <div class="weeks">${themes.map((title,i)=>`<button data-do="week" data-id="${i}" aria-pressed="${week===i}">${weekName(i)} · ${title}</button>`).join('')}</div>
 <div class="row"><b>${weekName(week)}已读 ${group.filter(n=>n.done).length} / ${group.length} 篇</b><span><button data-do="slide" data-id="-1" aria-label="向前翻故事">←</button> 左右滑动 <button data-do="slide" data-id="1" aria-label="向后翻故事">→</button></span></div>
 <div class="lane" aria-label="本周学习路线">${group.map(n=>{
 const lock=!n.done&&!n.active,l=lessons[n.i];
 return `<button class="node" data-do="node" data-id="${n.i}" data-state="${n.status}" ${lock?'disabled':''} aria-current="${n.active?'step':'false'}">
 <span class="row"><b>DAY ${String(n.i+1).padStart(2,'0')}</b><span>${lock?lockIcon+' 未解锁':(today.includes(n.i)||n.active&&!n.done?'今天 · ':'')+n.status}</span></span>
 <span class="nodeName">${medal(n.i,l)}${l.titleZh}</span><small lang="en">${l.title}</small>
 <small>${lock?'按顺序读完前面的故事后解锁':n.done?when(dates.get(n.i)):when(d)} · ${l.ids.length} 个词${n.due?'<span class="due"> · 复习 '+n.due+'</span>':''}</small>
 <span class="steps">${['听读','词汇','练习','造句'].map((t,j)=>`<span class="${n.steps[j]?'checked':''}">${t}</span>`).join('')}</span></button>`;
 }).join('')}</div>
 <small class="taskLabel">${p.pending?'到期旧词会在练习中出现':s.session.queue.length>s.session.ids.length||s.session.priorReview?'复习完成':'今天没有到期复习'} · 每天最多读两篇新故事。</small></section>`;
}
export function wall(s,lessons){
 const p=journey(s,lessons),all=badges(s,lessons,p);
 const next=p.route.find(n=>n.active&&!n.done)||p.route.find(n=>!n.done);
 return `<div class="row"><h2>徽章墙 · 已获 ${all.filter(b=>b.earned).length} / ${all.length} 枚</h2><button class="plain" data-do="closeWall">返回</button></div>
 ${next?`<div class="readerDay">下一枚 · ${all[next.i].name}<small>${all[next.i].left}</small><progress aria-label="下一枚徽章" max="5" value="${next.steps.filter(Boolean).length}"></progress></div>`:''}
 <small>完成故事可得故事章。到期词答对并提交才算复习，错题再练不重复计数。</small>
 <div class="row postcard" ${s.next?'':'hidden'}><span id="cardText">我在 PET 晨读完成了 ${s.next} 篇故事，收集了 ${all.filter(b=>b.earned).length} 枚徽章。一起读下一篇吧！</span>
 <button class="plain" data-do="copyCard">复制加油卡</button></div>
 <div class="chips">${['全部','已获得','待解锁','里程碑'].map((t,i)=>`<button data-do="filterBadge" data-id="${i}" aria-pressed="${!i}">${t}</button>`).join('')}</div>
 <div class="badges">${all.map((b,i)=>{
 const story=i<lessons.length,future=story&&!b.earned&&i!==next?.i;
 return `<div data-milestone="${!story}" class="award ${b.earned?'won':''}">${medal(i,lessons[i],story?undefined:i-lessons.length)}<b>${future?'DAY '+String(i+1).padStart(2,'0')+' 解锁':b.name}</b><small>${future?'完成对应故事':b.rule.replace('天《','篇《')}</small><small>${b.earned?'✓ 已获得 '+when(s.badges[b.id]):lockIcon+' '+(future?'待解锁':b.left)}</small></div>`;
 }).join('')}</div>`;
}
