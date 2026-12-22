const dialog=document.getElementById('contest');
const icons=['小鲸鱼','小松鼠','小兔子','小企鹅','小海龟','小熊猫'];
const avatar=i=>`<img width="36" height="36" alt="${icons[i]}" src="avatars.svg#a${i}">`;
const day=()=>Math.floor((Date.now()+28800000)/86400000);
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
const rules=`<details><summary>怎样得分？会分享什么？</summary>
<p>房间从创建日算起共 30 天，按北京时间统计，周一换周。加入后，每天最多计一篇，完成得 10 分，六个新词每个首次独立答对得 10/6 分，合计四舍五入。看提示或错后重试不加首次分。有到期词并完成复习得 5 分，提交含所选词的造句得 5 分。每天最高 30 分。</p>
<p>每周挑战共 5 题，每题首次答对得 2 分。每篇和每周只记一次，可再练。缺勤不扣分，平分并列。</p>
<p>只同步比赛昵称、头像、课程完成情况、徽章总数和计分数据。个人错题、作答原文、造句留在本机。房间码只发给同学，持码者可加入查看。请固定在同一浏览器和昵称档案使用，清除数据会失去身份。</p></details>`;
async function api(body){
 const response=await fetch('/api/pet',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 const result=await response.json();
 if(!response.ok)throw new Error(result.error||'连接失败，请重试');
 return result;
}
function swim(members,title){
 return `<section class="swimmers"><div class="row"><strong>${title}</strong><small>已读故事 · 共 30 篇</small></div>
 <div class="tracks">${members.map(m=>`<div class="swimmer${m.self?' mine':''}" data-stories="${m.stories}">
 <b>${m.name}${m.self?'（我）':''}</b><div class="track" style="--pos:${m.stories/30*100}%;--color:${['#3aa2cc','#d98932','#e4708d','#7774cb','#359a79','#c26441'][m.avatar]}"><span>${avatar(m.avatar)}</span></div><strong>${m.stories} 篇</strong></div>`).join('')}</div></section>`;
}
export function contests(state,save){
 let period='total',busy=false,last=null;
 const status=t=>{const el=dialog.querySelector('[role=status]');if(el)el.textContent=t;};
 const race=()=>state()?.race;
 function drawSwim(){
  const r=race(),el=document.getElementById('swim');
  if(!el)return;
  const button=document.querySelector('.raceOpen');
  if(button)button.textContent=r?.host?'家长组织台':'同学比赛';
  if(!r){
   el.innerHTML='<div class="row swimmers"><div><strong>同学泳道</strong><small>用房间码加入小组，看看同学们各读完了几篇。</small></div><button data-do="room" class="plain">加入小组</button></div>';
   return;
  }
  if(last?.code!==r.code){el.textContent='正在同步同学们的进度…';return;}
  el.innerHTML=last.members.length?swim(last.members.map(m=>({...m,self:m.name===r.name})),'同学泳道 · '+last.members.length+' 人'):'房间已建好，邀请同学加入后就能看到泳道。';
 }
 function show(){

  const r=race();
  dialog.innerHTML=`<div class="row"><h2>${r?.host?'家长组织台':'同学比赛'}</h2><button class="link" data-race="back">返回</button></div>
   <div role="status"></div>
   ${!r?`<p>与认识的同学一起读 30 天。加入后，房间内会显示你的昵称、头像、已有的总篇数、徽章数和新成绩。错题和造句留在本机。</p>
   <form id="joinRoom">
   <label>房间码<input name="code" required maxlength="8" minlength="8" placeholder="8 位字母或数字" autocapitalize="characters" autocomplete="off"></label>
   <label>比赛昵称<input name="name" required maxlength="12" placeholder="请用小名" autocomplete="off"></label>
   <fieldset><legend>选个头像</legend>${icons.map((label,i)=>`<label><input type="radio" name="icon" value="${i}" ${i?'':'checked'}>${avatar(i)}</label>`).join('')}</fieldset>
   <button class="primary">加入比赛</button></form>
   <p>家长请在单独的本机档案建房，孩子切换到自己的档案后加入。组织者不参加计分。</p>
   <button class="plain" data-race="create">家长创建房间</button>`:
   `<div class="row roomCode"><div>房间码 <strong>${r.code}</strong><small>${r.host?'把房间码告诉同学':r.name+' · 只计加入后的新成绩'}</small></div>
   <button data-race="refresh" class="plain">刷新</button></div>
   <div class="row filters">${['today','week','total'].map((key,i)=>`<button data-race="${key}" aria-pressed="${key===period}">${['今日榜','本周榜','30 天总榜'][i]}</button>`).join('')}</div>
   <div id="ranks">正在查看小组进度…</div>
   <button class="link" data-race="leave">${r.host?'结束比赛并清空房间':'断开本机连接'}</button>
   <div id="confirm"></div>`}
   ${rules}`;
  if(!dialog.open)dialog.showModal();
  if(r)refresh();
 }
 function draw(){
  if(!last||!dialog.open||last.code!==race()?.code)return;
  const rows=[...last.members].sort((a,b)=>b[period]-a[period]);
  const week=Math.min(3,Math.max(0,Math.floor((day()-(last.end-29))/7)));
  const end=new Date(last.end*86400000).toISOString().slice(0,10);
  let rank=0;
  dialog.querySelector('#ranks').innerHTML=`<small>${rows.length} 位同学 · ${day()>last.end?'已结束':'截至 '+end} · 第 ${week+1} 周挑战</small>
    ${rows.length?swim(rows,'同学泳道')+'<ul>'+rows.map((m,i)=>{
     if(!i||rows[i-1][period]!==m[period])rank=i+1;
     return `<li><b>${rank}</b>${avatar(m.avatar)}<div><b>${m.name}</b>
       <small>完成 ${m.days} 天 · 徽章 ${m.badges} 枚 · 周挑战 ${m.challenges[week]===null?'未完成':m.challenges[week]+' 分'}</small></div>
       <strong>${m[period]} 分</strong></li>`;
    }).join('')+'</ul>':'<p>等同学用房间码加入吧。</p>'}`;
 }
 async function refresh(){
  const r=race();if(!r||busy)return;
  busy=true;
  try{
   do{
    const event=r.pending[0];
    const result=await api({op:event?'submit':'view',token:r.token,code:r.code,event});
    if(r!==race())return;
    r.end=result.end;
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
 async function enter(host,fields={}){
  if(race()||busy)return;
  const s=state(),token=secret();
  busy=true;status('正在连接房间…');
  try{
   const result=await api({...fields,...(host?{}:{stories:s.next,badges:Object.keys(s.badges).length}),op:host?'create':'join',token});
   if(state()!==s)return;
   s.race={host,token,code:result.code,name:fields.name,end:result.end,pending:[]};
   if(!save())throw Error('浏览器没有保存身份，请检查本机存储权限。');last=result;drawSwim();
   if(dialog.open){busy=false;show();draw();}
  }catch(e){status(e.message);}
  finally{busy=false;}
 }
 dialog.addEventListener('submit',e=>{
  e.preventDefault();
  const f=new FormData(e.target);
  const name=f.get('name').normalize('NFKC').trim();
  enter(false,{name,code:f.get('code').trim().toUpperCase(),avatar:Number(f.get('icon'))});
 });
 setInterval(()=>{if(race()&&!document.hidden&&(dialog.open||document.getElementById('swim')))refresh();},30000);
 dialog.addEventListener('click',async e=>{
  const op=e.target.closest('button')?.dataset.race;
  if(op==='back')dialog.close();
  if(op==='create')return enter(true);
  if(op==='refresh')return refresh();
  if(['week','today','total'].includes(op)){
   period=op;
   dialog.querySelectorAll('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.race===period)));
   draw();
  }
  if(op==='leave')dialog.querySelector('#confirm').innerHTML=`<p>${race().host?'所有成员和成绩将移除，无法恢复。':'房间内仍保留成绩，断开后不能恢复这个比赛身份。'}</p><button data-race="confirm">确认${race().host?'清空':'断开'}</button>`;
  if(op==='confirm'&&!busy){
   const r=race();
   try{
    busy=true;
    if(r.host)await api({op:'close',token:r.token,code:r.code});
    if(r!==race())return;
    delete state().race;last=null;save();drawSwim();show();
   }catch(err){status(err.message);}
   finally{busy=false;}
  }
 });
 window.addEventListener('online',()=>{if(race()?.pending.length)refresh();});
 return {show,refresh,drawSwim,submit(event){
  const r=race();
  if(!r||r.host||day()>r.end)return;
  r.pending.push({...event,date:day(),badges:Object.keys(state().badges).length});
  save();refresh();
 }};
}
