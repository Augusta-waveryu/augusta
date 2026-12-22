const dialog=document.getElementById('contest');
const icons=['小鲸鱼','小松鼠','小兔子','小企鹅','小海龟','小熊猫'];
const avatar=i=>`<img width="36" height="36" alt="${icons[i]}" src="avatars.svg#a${i}">`;
const day=()=>Math.floor((Date.now()+28800000)/86400000);
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
const rules=`<details><summary>怎样得分？会分享什么？</summary>
<p>房间长期开放，累计总榜一直保留得分。今日榜和本周榜按北京时间统计，周一换周。每天最多读两篇新故事。加入后，每天只给第一篇晨读计分。再学一课也能拿徽章、增加篇数，不会改变当天的晨读分数。完成第一篇得 10 分，六个新词每个首次独立答对得 10/6 分，合计四舍五入。看提示或错后重试不加首次分。有到期词并完成复习得 5 分，提交含所选词的造句得 5 分。晨读每天最高 30 分。</p>
<p>每周挑战共 5 题，每题首次答对得 2 分。每篇和每周只记一次，可再练。缺勤不扣分，平分并列。</p>
<p>只同步比赛昵称、头像、课程完成情况、徽章总数和计分数据。个人错题、作答原文、造句留在本机。房间码只发给同学，持码者可加入查看。请固定在同一浏览器和昵称档案使用，清除数据会失去身份。</p></details>`;
export async function api(body){
 const response=await fetch('/api/pet',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 const result=await response.json();
 if(!response.ok)throw Object.assign(new Error(result.error||'连接失败，请重试'),{status:response.status});
 return result;
}
function swim(members,title,count){
 return `<section class="swimmers"><div class="row"><strong>${title}</strong><small>已读故事 · 已更新 ${count} 篇</small></div>
 <div class="tracks">${members.map(m=>`<div class="swimmer${m.self?' mine':''}" data-stories="${m.stories}">
 <b>${m.name}${m.self?'（我）':''}</b><div class="track" style="--count:${count};--pos:${m.stories/count*100}%;--color:${['#3aa2cc','#d98932','#e4708d','#7774cb','#359a79','#c26441'][m.avatar]}"><span>${avatar(m.avatar)}</span></div><strong>${m.stories} 篇</strong></div>`).join('')}</div></section>`;
}
export function ranks(last,period){
  const rows=[...last.members].sort((a,b)=>b[period]-a[period]);
  const week=last.currentWeek;
  let rank=0;
  return `<small>${rows.length} 位同学 · 长期学习 · 第 ${week+1} 周挑战</small>
    ${rows.length?swim(rows,'同学泳道',last.lessonCount)+'<ul>'+rows.map((m,i)=>{
     if(!i||rows[i-1][period]!==m[period])rank=i+1;
     return `<li><b>${rank}</b>${avatar(m.avatar)}<div><b>${m.name}</b>
       <small>完成 ${m.days} 天 · 已读 ${m.stories} 篇 · 徽章 ${m.badges} 枚 · 周挑战 ${m.challenges[week]===null?'未完成':m.challenges[week]+' 分'}</small></div>
       <strong>${m[period]} 分</strong></li>`;
    }).join('')+'</ul>':'<p>等同学用房间码加入吧。</p>'}`;
}
export function contests(state,save){
 let period='total',busy=false,last=null;
 const status=t=>{const el=dialog.querySelector('[role=status]');if(el)el.textContent=t;};
 const race=()=>state()?.race;
 function drawSwim(){
  const r=race(),el=document.getElementById('swim');
  if(!el)return;
  if(!r){
   el.innerHTML='<div class="row swimmers"><div><strong>同学泳道</strong><small>用房间码加入小组，看看同学们各读完了几篇。</small></div><button data-do="room" class="plain">加入小组</button></div>';
   return;
  }
  if(last?.code!==r.code){el.textContent='正在同步同学们的进度…';return;}
  el.innerHTML=last.members.length?swim(last.members.map(m=>({...m,self:m.name===r.name})),'同学泳道 · '+last.members.length+' 人',last.lessonCount):'房间已建好，邀请同学加入后就能看到泳道。';
 }
 function show(){

  const r=race();
  dialog.innerHTML=`<div class="row"><h2>同学比赛</h2><button class="link" data-race="back">返回</button></div>
   <div role="status"></div>
   ${!r?`<p>每天和同学一起读故事，看看彼此的进步。加入后，房间内会显示你的昵称、头像、已有的总篇数、徽章数和新成绩。错题和造句留在本机。</p>
   <form id="joinRoom">
   <label>房间码<input name="code" required maxlength="8" minlength="8" placeholder="8 位字母或数字" autocapitalize="characters" autocomplete="off"></label>
   <label>比赛昵称<input name="name" required maxlength="12" placeholder="请用小名" autocomplete="off"></label>
   <fieldset><legend>选个头像</legend>${icons.map((label,i)=>`<label><input type="radio" name="icon" value="${i}" ${i?'':'checked'}>${avatar(i)}</label>`).join('')}</fieldset>
   <button class="primary">加入比赛</button></form>
   <p>家长新建比赛后会收到一次性展示的管理链接。请用自己的设备建房，私下保存链接。</p>
   <button class="plain" data-race="create">家长创建房间</button>`:
   `<div class="row roomCode"><div>房间码 <strong>${r.code}</strong><small>${r.name} · 只计加入后的新成绩</small></div>
   <button data-race="refresh" class="plain">刷新</button></div>
   <div class="row filters">${['today','week','total'].map((key,i)=>`<button data-race="${key}" aria-pressed="${key===period}">${['今日榜','本周榜','累计总榜'][i]}</button>`).join('')}</div>
   <div id="ranks">正在查看小组进度…</div>
   <button class="link" data-race="leave">断开本机连接</button>
   <div id="confirm"></div>`}
   ${rules}`;
  if(!dialog.open)dialog.showModal();
  if(r)refresh();
 }
 function draw(){
  if(!last||!dialog.open||last.code!==race()?.code)return;
  dialog.querySelector('#ranks').innerHTML=ranks(last,period);
 }
 async function refresh(){
  const r=race();if(!r||busy)return;
  busy=true;
  try{
   do{
    const event=r.pending[0];
    const result=await api({op:event?'submit':'view',token:r.token,code:r.code,event});
    if(r!==race())return;
    if(Object.hasOwn(r,"end")){delete r.end;save();}
    last=result;
    if(event){r.pending.shift();save();}
   }while(r.pending.length);
   drawSwim();draw();status('已同步 · 每 30 秒更新');
  }catch(err){
   if(r===race()){
    status(err.message+(r.pending.length?'，成绩仍在本机等待同步。':''));
    const el=document.getElementById('swim');
    if(el)el.innerHTML='<div class="row swimmers">同学泳道暂时未更新<button class="plain" data-do="room">查看比赛</button></div>';
   }
  }finally{busy=false;if(r!==race()&&race())refresh();}
 }
 async function enter(fields){
  if(race()||busy)return;
  const s=state(),token=secret();
  busy=true;status('正在连接房间…');
  try{
   const result=await api({...fields,stories:s.next,badges:Object.keys(s.badges).length,op:'join',token});
   if(state()!==s)return;
   s.race={token,code:result.code,name:fields.name,pending:[]};
   if(!save())throw Error('浏览器没有保存身份，请检查本机存储权限。');last=result;drawSwim();
   if(dialog.open){busy=false;show();draw();}
  }catch(e){status(e.message);}
  finally{busy=false;}
 }
 let linkExpiry;
 function forget(){
  clearTimeout(linkExpiry);
  if(dialog.querySelector('#privateLink'))dialog.replaceChildren();
 }
 dialog.addEventListener('close',forget);
 window.addEventListener('pagehide',()=>{forget();dialog.close();});
 async function createRoom(){
  if(race()||busy)return;
  busy=true;
  const s=state();
  dialog.querySelectorAll('button').forEach(b=>b.disabled=true);
  status('正在建房…');
  try{
   const result=await api({op:'create',version:2});
   if(!dialog.open||state()!==s)return;
   const link=new URL('manage.html',location.href);
   link.hash=new URLSearchParams({room:result.code,key:result.adminKey});
   dialog.innerHTML=`<h2>房间已建好</h2>
    <div class="roomCode">给同学的房间码　<strong>${result.code}</strong></div>
    <b>管理链接只显示这一次，请私下保存、不要转发。</b>
    <p>任何拿到链接的人都能管理房间。请用自己的设备打开，关掉这里或 5 分钟后链接就会隐藏。</p>
    <code id="privateLink"></code>
    <div class="row"><button class="plain" data-race="copy">复制管理链接</button>
    <button class="primary" data-race="back">已保存，关闭</button></div>
    <div role="status"></div>`;
   dialog.querySelector('#privateLink').textContent=link.href;
   linkExpiry=setTimeout(()=>{forget();dialog.close();},300000);
  }catch(e){status(e.message);}
  finally{busy=false;dialog.querySelectorAll('button').forEach(b=>b.disabled=false);}
 }
 dialog.addEventListener('cancel',e=>{if(busy&&!race())e.preventDefault();});
 dialog.addEventListener('submit',e=>{
  e.preventDefault();
  const f=new FormData(e.target);
  const name=f.get('name').normalize('NFKC').trim();
  enter({name,code:f.get('code').trim().toUpperCase(),avatar:Number(f.get('icon'))});
 });
 setInterval(()=>{if(race()&&!document.hidden&&(dialog.open||document.getElementById('swim')))refresh();},30000);
 dialog.addEventListener('click',async e=>{
  const op=e.target.closest('button')?.dataset.race;
  if(op==='back')dialog.close();
  if(op==='create')return createRoom();
  if(op==='copy'){
   const link=dialog.querySelector('#privateLink');
   try{await navigator.clipboard.writeText(link.textContent);status('已复制，只粘贴到你的私人备忘录。');}
   catch{window.getSelection().selectAllChildren(link);status('请长按链接复制。');}
  }
  if(op==='refresh')return refresh();
  if(['week','today','total'].includes(op)){
   period=op;
   dialog.querySelectorAll('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.race===period)));
   draw();
  }
  if(op==='leave')dialog.querySelector('#confirm').innerHTML=`<p>房间内仍保留成绩，断开后不能恢复这个比赛身份。</p><button data-race="confirm">确认断开</button>`;
  if(op==='confirm'&&!busy){
   const r=race();
   try{
    busy=true;
    if(r!==race())return;
    delete state().race;last=null;save();drawSwim();show();
   }catch(err){status(err.message);}
   finally{busy=false;}
  }
 });
 window.addEventListener('online',()=>{if(race()?.pending.length)refresh();});
 return {show,refresh,drawSwim,submit(event){
  const r=race();
  if(!r)return;
  if(event.type==='day')event.stories=state().next;
  r.pending.push({...event,date:day(),badges:Object.keys(state().badges).length});
  save();refresh();
 }};
}
