import {checkCloud} from './availability.js';
import {avatarNames,avatar,trackColor} from './avatars.js';
const dialog=document.getElementById('contest');
const esc=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const day=()=>Math.floor((Date.now()+28800000)/86400000);
async function memberToken(id,code){
 const bytes=new TextEncoder().encode('pet-join-v1:'+code+':'+id);
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
const rules=`<details><summary>怎样得分？会分享什么？</summary>
<p>房间长期开放，累计总榜一直保留得分。今日榜和本周榜按北京时间统计，周一换周。每天最多读两篇新故事。加入后，每天只给第一篇晨读计分。加读一篇也能拿徽章、增加篇数，不会改变当天的晨读分数。完成第一篇得 10 分，六个新词每个首次独立答对得 10/6 分，合计四舍五入。看提示或错后重试不加首次分。有到期词并完成复习得 5 分，提交含所选词的造句得 5 分。晨读每天最高 30 分。</p>
<p>每周挑战共 5 题，每题首次答对得 3 分练习分，折合 2 分榜单分。每篇和每周只记一次，可再练。缺勤不扣分，平分并列。</p>
<p>同学只看到昵称、头像、课程完成情况、徽章数和分数。房间家长还可以查看学习时间、正确率、待复习数和全组易错词统计。榜单不展示个人答案和造句。知道小名和头像的人也能进入档案，可在原设备开启换机保护。房间码可给同学，学习 ID 请自己保管。</p></details>`;
export async function api(body){
 checkCloud();
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),18000);
 try{
  const response=await fetch('/api/pet',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',signal:controller.signal});
  checkCloud(response);
  const result=await response.json();
  if(!response.ok)throw Object.assign(new Error(result.error||'连接失败，请重试'),{status:response.status});
  return result;
 }finally{clearTimeout(timeout);}
}
function swim(members,title,count){
 return `<section class="swimmers"><div class="row"><strong>${title}</strong><small>按已读篇数从多到少排列 · 共 ${count} 篇</small></div>
 <div class="tracks">${[...members].sort((a,b)=>b.stories-a.stories).map(m=>`<div class="swimmer${m.self?' mine':''}" data-stories="${m.stories}">
 <b>${esc(m.name)}${m.self?'（我）':''}</b><div class="track" style="--count:5;--pos:${m.stories/count*100}%;--color:${trackColor(m.avatar)}"><span>${avatar(m.avatar)}<i>${esc(Array.from(m.name)[0])}</i></span></div><strong>${m.stories} 篇</strong></div>`).join('')}</div></section>`;
}
export function ranks(last,period){
  const rows=[...last.members].sort((a,b)=>b[period]-a[period]);
  const week=last.currentWeek;
  const monday=day()-(day()+3)%7,fmt=d=>new Date(d*86400000).toISOString().slice(5,10);
  if(last.hideScores&&last.start==null)return '<p>家长已收起榜单和泳道。你的学习记录仍会保存。</p>';
  if(period==='today'&&rows.length&&rows.every(m=>!m.today))return '<p>今天还没人得分</p>';
  let rank=0;
  return `<small>${rows.length} 位同学 · 长期学习 · 本周 ${fmt(monday)} 至 ${fmt(monday+6)} · 北京时间 · 第 ${week+1} 周挑战</small>
    ${rows.length?'<ul>'+rows.map((m,i)=>{
     if(!i||rows[i-1][period]!==m[period])rank=i+1;
     const gap=rank>1?rows[rank-2][period]-m[period]:0;
     return `<li class="${m.self?'mine':''}"><b>${m[period]?rank:'—'}</b>${avatar(m.avatar)}<div><b>${esc(m.name)}${m.self?' · 我':''}</b>${m.self&&gap?'<small>距上一名 '+gap+' 分</small>':''}
       <small>完成 ${m.days} 天 · 已读 ${m.stories} 篇 · 徽章 ${m.badges} 枚 · 周挑战 ${m.challenges[week]===null?'未完成':m.challenges[week]+' 分'}</small></div>
       <strong>${m[period]} 分</strong></li>`;
    }).join('')+'</ul>':'<p>等同学用房间码加入吧。</p>'}`;
}
export function contests(state,save,reader){
 let period='total',busy=false,last=null,retryTimer,delay=1000;
 const status=t=>{const el=dialog.querySelector('[role=status]');if(el)el.textContent=t;};
 const race=()=>state()?.race;
 function drawSwim(){
  const r=race(),el=document.getElementById('swim');
  if(!el)return;
  el.hidden=!r||!!(last?.code===r?.code&&last?.hideScores);
  if(el.hidden){el.replaceChildren();return;}
  if(!r){el.replaceChildren();return;}
  if(last?.code!==r.code){el.textContent='正在同步同学们的进度…';return;}
  el.innerHTML=last.members.length?swim(last.members.map(m=>({...m,self:m.name===r.name})),'同学泳道 · '+last.members.length+' 人',last.lessonCount):'房间已建好，邀请同学加入后就能看到泳道。';
 }
 function show(){

  const r=race(),name=reader.name();
  dialog.innerHTML=`<div class="row"><h2>${r?'我的房间':'加入同学小组'}</h2><button class="link" data-race="back">返回</button></div>
   ${!r?`<form id="joinRoom">
   <label>房间码<input name="code" required maxlength="8" minlength="8" placeholder="8 位字母或数字" autocapitalize="characters" autocomplete="off"></label>
   ${name?`<div class="joinIdentity">我的小名<div class="row"><strong id="joinName">${esc(name)}</strong><button type="button" class="link" data-race="rename">修改</button></div></div>`:
   '<label>我的小名<input name="name" required maxlength="24" placeholder="取个小名，不填真名" autocomplete="off"></label>'}
   <fieldset><legend>选个头像　<span id="chosenAvatar" aria-live="polite">${avatarNames[0]}</span></legend>
    <div class="portraitGrid">${avatarNames.map((label,i)=>`<label><input type="radio" name="icon" aria-label="${label}" value="${i}" ${i?'':'checked'}><span>${avatar(i)}</span></label>`).join('')}</div>
   </fieldset>
   <small>${name?'':'小名会绑定到学习 ID。'}同学能看到你的小名、头像、已读篇数、徽章和分数。房间家长还能看学习时间、正确率、待复习数和全组易错词。榜单不展示你的答案和造句。知道小名和头像的人也能进入档案，可在原设备开启换机保护。</small>
   <div role="status"></div>
   <button class="primary" type="submit">加入比赛</button></form>`:
   `<div role="status"></div><div class="row roomCode"><div>房间码 <button data-race="mask" aria-pressed="false">•••••••• 显示</button><small>${esc(r.name)} · 只计加入后的新成绩</small></div>
   <button data-race="refresh" class="plain">刷新</button></div>
   <div class="row filters">${['today','week','total'].map((key,i)=>`<button data-race="${key}" aria-pressed="${key===period}">${['今日榜','本周榜','累计总榜'][i]}</button>`).join('')}</div>
   <div id="ranks">正在查看小组进度…</div>
   ${reader.limited()?'':'<button class="link" data-race="leave">退出小组</button>'}
   <div id="confirm"></div>`}
   ${rules}`;
  if(!r&&reader.limited()){
   const i=state().avatar;
   dialog.querySelectorAll('#joinRoom [name=icon]').forEach(el=>{
    el.checked=Number(el.value)===i;
    if(!el.checked)el.closest('label').remove();
   });
   dialog.querySelector('#chosenAvatar').textContent=avatarNames[i];
   dialog.querySelector('[data-race=rename]')?.remove();
  }
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
  if(r)refresh();
 }
 function draw(){
  if(!last||!dialog.open||last.code!==race()?.code)return;
  dialog.querySelector('#ranks').innerHTML=ranks({...last,members:last.members.map(m=>({...m,self:m.name===race().name}))},period);
 }
 async function refresh(){
  const r=race();if(!r||busy)return;
  busy=true;
  try{
   clearTimeout(retryTimer);
   do{
    const event=r.pending[0];
    let result;
    try{result=await api({op:event?'submit':'view',token:r.token,code:r.code,event});}
    catch(e){
     // Daily cap is a final business decision, unlike a transient ETag conflict.
     // Retain the lesson locally and in the profile without blocking later days.
     if(r===race()&&event?.type==='day'&&e.status===409&&e.message.includes('两课')){
      r.pending.shift();save();
      result=await api({op:'view',token:r.token,code:r.code});
     }else throw e;
    }
    if(r!==race())return;
    if(Object.hasOwn(r,"end")){delete r.end;save();}
    last=result;delay=1000;
    const me=result.members.find(m=>m.name===r.name);
    if(me&&state().avatar!==me.avatar){state().avatar=me.avatar;save();}
    if(event&&r.pending[0]===event){r.pending.shift();save();}
   }while(r.pending.length);
   drawSwim();draw();status('已同步 '+new Date().toTimeString().slice(0,5)+' · 打开时每 5 分钟更新');
  }catch(err){
   if(r===race()){
    const temporary=!err.status||err.status>=500||err.status===429;
    if(temporary){
     status('进度已保留，正在帮你同步。');
     if(r.pending.length||dialog.open)retryTimer=setTimeout(refresh,Math.max(err.retryAfter||0,delay)+500+Math.random()*300);
     delay=Math.min(600000,delay*2);
    }else status(err.message);
    const el=document.getElementById('swim');
    if(el)el.innerHTML='<div class="row swimmers">同学泳道暂时未更新，请稍后再试。</div>';
   }
  }finally{busy=false;if(r!==race()&&race())refresh();}
 }
 async function enter(fields){
  if(race()||busy)return;
  const s=state();
  busy=true;status('正在连接房间…');
  dialog.querySelectorAll('button,input').forEach(b=>b.disabled=true);
  try{
   const name=reader.resolve(fields.name);
   const token=await memberToken(reader.credential(),fields.code);
   let result;
   for(let i=0;i<3;i++){
    try{
     result=await api({...fields,name,stories:s.next,badges:Object.keys(s.badges).length,op:'join',token});
     break;
    }catch(e){
     if(e.retryAfter||e.status&&e.status<500||i===2)throw e;
     await new Promise(r=>setTimeout(r,400*(i+1)));
    }
   }
   if(state()!==s)return;
   s.avatar=fields.avatar;
   s.race={token,code:result.code,name,pending:[]};
   if(!save())throw Error('浏览器没有保存身份，请检查本机存储权限。');
   last=result;
   reader.register(name);
   reader.changed();
   if(dialog.open){busy=false;show();draw();}
  }catch(e){
   if(state()===s)status(!e.status||e.status>=500?'连接有点慢，请再试一次。':e.message);
  }finally{
   busy=false;
   dialog.querySelectorAll('button,input').forEach(b=>b.disabled=false);
  }
 }
 window.addEventListener('pagehide',()=>dialog.close());
 dialog.addEventListener('cancel',e=>{if(busy&&!race())e.preventDefault();});
 dialog.addEventListener('change',e=>{
  if(e.target.name==='icon')dialog.querySelector('#chosenAvatar').textContent=avatarNames[e.target.value];
 });
 dialog.addEventListener('submit',e=>{
  e.preventDefault();
  const f=new FormData(e.target);
  enter({name:f.get('name')||'',code:f.get('code').trim().toUpperCase(),avatar:Number(f.get('icon'))});
 });
 setInterval(()=>{if(race()&&!document.hidden&&dialog.open)refresh();},300000);
 dialog.addEventListener('click',async e=>{
  const op=e.target.closest('button')?.dataset.race;
  if(op==='mask'){
   const btn=e.target.closest('button'),visible=btn.getAttribute('aria-pressed')==='true';
   btn.textContent=visible?'•••••••• 显示':race().code+' 隐藏';btn.setAttribute('aria-pressed',String(!visible));return;
  }
  if(op==='back')dialog.close();
  if(op==='rename'){dialog.close();reader.edit();return;}
  if(op==='refresh')return refresh();
  if(['week','today','total'].includes(op)){
   period=op;
   dialog.querySelectorAll('.filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.race===period)));
   draw();
  }
  if(op==='leave')dialog.querySelector('#confirm').innerHTML=`<p>这个学习 ID 会在所有设备上退出小组，房间内仍保留成绩。</p><button data-race="confirm">确认断开</button>`;
  if(op==='confirm'&&!busy){
   const r=race();
   try{
    busy=true;
    if(r!==race())return;
    delete state().race;last=null;save();reader.changed();show();
   }catch(err){status(err.message);}
   finally{busy=false;}
  }
 });
 window.addEventListener('online',()=>{if(race()?.pending.length)refresh();});
 return {show,refresh,drawSwim,submit(event){
  const r=race();
  if(!r)return;
  if(r.pending.some(e=>e.type===event.type&&e.n===event.n))return;
  if(event.type==='day')event.stories=state().next;
  r.pending.push({...event,date:day(),badges:Object.keys(state().badges).length});
  save();refresh();
 }};
}
