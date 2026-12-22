import {journey,badges} from './journey.js';
const symbols=[
 '<circle cx="8" cy="8" r="5"/><path d="m12 12 9 9m-4-4 3-3m-6 0 2-2"/>',
 '<path d="M2 17q10 3 20 0M6 17 4 8h16l-2 9M6 14h12M12 1v4M5 3l2 2m12-2-2 2"/>',
 '<path d="M3 9h7a5 5 0 1 1 8 4l4 1q-2 9-13 6-6-2-6-11ZM12 6 7 5l3 3M15 7h.1"/>',
 '<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12ZM17 3v6m-3-3h6"/>',
 '<path d="M7 14Q9 3 21 3 21 15 10 17ZM8 10l-5 1v5l4-2m7 2-1 5H8l2-4m-4 1-3 3"/><circle cx="15" cy="9" r="1.5"/>',
 '<path d="M6 13q-6-8 4-8 7-7 9 1 2 5-4 6 0 9-8 9-5 0-1-8ZM10 15h.1M7 18h.1"/><circle cx="14" cy="7" r="2"/>',
 '<path d="M2 16h20l-4 5H6ZM12 16V2l8 11h-8M9 6l-5 7h5Z"/>',
 '<path d="M12 21V10Q12 2 21 3q0 8-9 8M12 16Q2 16 3 7q9 0 9 9M6 21h12"/>',
 '<path d="M4 9a9 9 0 1 1 0 7M3 3v7h7m-1 3 3 3 5-6"/>',
 '<path d="M6 3h12v6q0 6-6 6t-6-6ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10"/>'
];
export function medal(i){
 return `<span class="medal tone${i%4}"><svg aria-hidden="true" viewBox="0 0 24 24">${symbols[i]}</svg></span>`;
}
export function dashboard(s,lessons){
 const p=journey(s,lessons),all=badges(s,lessons,p);
 return `<section class="stats"><strong>今日任务</strong><progress max="100" value="${p.percent}" aria-label="今日完成度"></progress><b>${p.percent}%</b><span>新词 <b>${s.session.ids.length}</b></span><span>待复习 <b>${p.pending}</b></span><span>已学 <b>${Object.keys(s.items).length}</b></span></section>
 <div class="checklist">${p.tasks.map(t=>`
 <button class="mission" data-do="task" data-id="${t.key}" data-state="${t.status}" ${!t.total?'disabled':''}>
 <span class="tick">${!t.total?'–':t.done?'✓':t.status==='进行中'?'◐':''}</span>
 <span><b>${t.title}</b><small>${t.rule}${t.total>1?' · '+t.n+'/'+t.total:''}</small></span>
 <span class="state">${t.total?t.status:''}</span></button>`).join('')}
 ${!p.complete?`<button class="submitStep" data-do="task" data-id="rate">最后一步 · 选出要再练的词并提交　${p.ready?'去提交 →':'还差 '+(p.total-p.count)+' 项'}</button>`:''}</div>
 <div class="row routeHead"><strong>${s.next>=7?'首周已完成！':'七天晨读'}　${s.next} / 7</strong><small>左右滑动看故事</small>
 <button id="collection" data-do="badges">${medal(9)} 徽章墙　${all.filter(b=>b.earned).length} / ${all.length}</button></div>
 <div class="lane" aria-label="七天学习路线">${p.route.map(n=>`
 <button class="node" data-do="node" data-id="${n.i}" data-state="${n.status}" aria-current="${n.active?'step':'false'}">
 <span class="row"><b>DAY 0${n.i+1}</b><span>${n.active&&!n.done?'今天 · ':''}${n.status}</span></span>
 <span class="nodeName">${n.done?medal(n.i):''}${lessons[n.i].titleZh}</span>
 <span class="row"><small>${lessons[n.i].ids.length} 个词</small>${n.due?`<small class="due">复习 ${n.due}</small>`:''}</span>
 <span class="steps">${['听读','词汇','练习','造句'].map((t,j)=>`<span class="${n.steps[j]?'checked':''}">${t}</span>`).join('')}</span>
 </button>`).join('')}</div>`;
}
export function wall(s,lessons){
 const all=badges(s,lessons);
 return `<div class="row"><h2>我的徽章　${all.filter(b=>b.earned).length} / ${all.length}</h2><button class="plain" data-do="closeWall">返回</button></div>
 <p>每天听完故事和词汇，答对练习与到期词，完成造句并提交自评，就能获得故事徽章。</p>
 <small>每个到期词答对并提交，算一次复习。错题本再练不重复计数。</small>
 <div class="row postcard"><span id="cardText">我在 PET 晨读完成了 ${s.next} 篇故事，收集了 ${all.filter(b=>b.earned).length} 枚徽章。一起读下一篇吧！</span>
 <button class="plain" data-do="copyCard">复制加油卡</button></div>
 <div class="badges">${all.map((b,i)=>`<div class="award ${b.earned?'won':''}">${medal(i)}<b>${b.name}</b><small>${b.rule}</small><small>${b.earned?'✓ 已获得':b.left}</small></div>`).join('')}</div>`;
}
