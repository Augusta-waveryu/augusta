const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const percent=n=>n===null?'—':Number((n*100).toFixed(1))+'%';
const score=n=>n===null?'—':Number(n.toFixed(1));
const rate=(n,d)=>d?percent(n/d):'—';
const stamp=d=>new Date(d*86400000).toISOString().slice(0,10);
const clock=t=>new Date(t+28800000).toISOString().slice(11,16);
const metric=(label,value,note='')=>`<div><small>${label}</small><strong>${value}</strong>${note?`<small>${note}</small>`:''}</div>`;

function trend(days){
 const peak=Math.max(1,...days.flatMap(d=>[d.active,d.stories]));
 return `<h3>近 14 天</h3>
  <div class="legend"><span>学习人数</span><span>完成篇数</span></div>
  <div class="fortnight">${days.map(d=>`
   <div class="daily" aria-label="${stamp(d.date)} 学习 ${d.active} 人，完成 ${d.stories} 篇">
    <div aria-hidden="true"><i style="height:${100*d.active/peak}%"><b>${d.active}</b></i>
    <i style="height:${100*d.stories/peak}%"><b>${d.stories}</b></i></div>
    <small>${stamp(d.date).slice(5).replace('-','/')}</small>
   </div>`).join('')}</div>`;
}
function distribution(label,bins,total){
 return `<div><h4>${label}</h4>${bins.map(b=>`<div class="bucket">
  <span>${b.max===null?b.min+'+':b.max===b.min?b.min:b.min+'–'+b.max} 分</span>
  <div><i style="width:${100*b.count/total}%"></i></div><b>${b.count} 人</b></div>`).join('')}</div>`;
}
function quality(a){
 const all=a.pending+a.reviewed;
 return `<h3>学习质量</h3>
  <div class="measures">
   ${metric('回忆与填空正确率',rate(a.right,a.attempts),a.attempts?'答对 '+a.right+' / '+a.attempts+' 次':'暂无逐题记录')}
   ${metric('今日到期复习完成率',rate(a.reviewed,all),all?'答对 '+a.reviewed+' / '+all+' 个词':a.synced?'已同步档案中没有到期词':'等待档案同步')}
  </div>
  <h4>最常答错的词</h4>
  ${a.mistakes.length?a.mistakes.map(w=>`<div class="miss"><div><b lang="en">${escape(w.en)}</b>
   <small>${escape(w.zh)}</small></div><span>${w.children} 人 · 错 ${w.misses} 次</span></div>`).join(''):
   '<small>'+(a.attempts?'已记录的回忆与填空都答对了。':'有了回忆和填空记录后，就能看到需要一起复习的词。')+'</small>'}
  ${a.legacyMisses?'<small>已补入 '+a.legacyMisses+' 条旧错题。每人每词只补有日期的最近一次，未计入正确率。</small>':''}
  <h4>每周挑战</h4>
  <div class="challengeRows">${a.challenges.map(c=>`<div><b>第 ${c.week} 周</b>
   <span>${c.participants} / ${a.children} 人完成</span>
   <span>${c.participants?'平均 '+score(c.mean)+' 分':'暂无成绩'}</span></div>`).join('')}</div>
  <small>满分 10 分。平均分只计算完成挑战的同学，包含 0 分。</small>`;
}
const columns=['小名','完成天数','已读篇数','徽章','总分','正确率','最近学习','待复习'];
export function detailRows(a,sort){
 const rows=[...a.rows].sort((x,y)=>y[sort]-x[sort]||y.total-x.total||y.stories-x.stories);
 return rows.map(r=>{
  const recent=r.last===null?'—':stamp(r.last)+(r.at?' '+clock(r.at):'');
  const values=[escape(r.name),r.days+' 天',r.stories+' 篇',r.badges+' 枚',r.total+' 分',
    rate(r.right,r.attempts),recent,r.due===null?'—':r.due+' 词'];
  return '<tr>'+values.map((v,i)=>i?`<td data-label="${columns[i]}">${v}</td>`:`<th scope="row">${v}</th>`).join('')+'</tr>';
 }).join('');
}
export function report(a,sort){
 if(!a.children)return '<p>还没有同学加入。第一位同学加入后，这里会显示学习统计。</p>';
 return `<div class="measures overview">
  ${metric('参赛同学',a.children+' 人')}${metric('今日学习',a.activeToday+' 人')}${metric('本周学习',a.activeWeek+' 人')}
  ${metric('累计已读',a.stories+' 篇')}${metric('人均完成',score(a.meanDays)+' 天')}${metric('平均进度',percent(a.progress))}
  ${metric('徽章总数',a.badges+' 枚')}${metric('档案已同步',a.synced+' / '+a.children)}
 </div>
 <small>${a.synced<a.children?'还没匹配档案的同学，学习人数只按房间收到的成绩统计。':''}答题、复习和易错词只统计已同步的档案。缺少记录时显示「—」。</small>
 <details><summary>这些数字怎么算？</summary>
 <p>按北京时间换日，周一开始新的一周。从加入小组当天算起，听完当前课的故事或目标词、提交答案、完成故事或挑战，都算当天学习。同一人每天只计一次。旧记录有的只能显示日期。</p>
 <p>完成天数按房间收到的故事日期去重。趋势图只计入组后提交的篇数。同一天读两篇算一天、两篇。累计篇数和徽章沿用泳道，包含加入前带来的进度。平均进度按每人已读篇数除以已发布的 ${a.lessons} 篇后取平均。</p>
 <p>回忆和填空按加入当天起记录的每次提交统计，包括改答。错题本再练、周挑战和造句单独处理。到期词包含逾期未复习的词，每人每词今天只算一次，答对就算完成。</p>
 </details>
 ${trend(a.trend)}
 <h3>得分分布</h3><div class="distributions">${distribution('今日',a.today,a.children)}${distribution('本周',a.week,a.children)}</div>
 ${quality(a)}
 <div class="row detailHeading"><h3>同学明细</h3><div>
 ${[['total','按总分'],['stories','按进度']].map(([k,v])=>`<button class="plain" data-sort="${k}" aria-pressed="${k===sort}">${v}</button>`).join(' ')}
 </div></div>
 <table aria-label="同学明细"><thead><tr>${columns.map(c=>'<th scope="col">'+c+'</th>').join('')}</tr></thead>
 <tbody>${detailRows(a,sort)}</tbody></table>`;
}
