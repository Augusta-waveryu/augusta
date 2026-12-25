import './compat.js';
import {courseData} from './course-data.js';
import {transferForm,mountTransfer} from './transfer.js?v=nick2';
import {cloudProfiles,formatID} from './cloud.js?v=sync4';
import {avatar} from './avatars.js';
import {course,weekOf,dailyResult} from './month.js';
import {contests} from './contest.js?v=sync4';
import {scene,sky} from './illustrations.js';
let routeWeek,themes,rounds,expanded=false;
import {journey,readToday,atLimit,completedOrder,firstUnread,collect,heard,focusGroup,groupOf} from './journey.js';
import {dashboard,wall} from './trail.js';
let panel=null,playlist=[],celebration;
import {prepare,day,read,save,openDay,startExtra,fresh,kind,correct,advance,finish,normalize} from './core.js';
import {pronounce,toggle,stop,rateChanged,setAudio} from './audio.js?v=listen1';
import {openListening,checkListener} from './listen-ui.js';

import {showInstallHint} from './identity.js';
import {joinName,roster,rosterKey,first,progressKey,changeReader,mistake,listMistakes} from './profiles.js';
const $=id=>document.getElementById(id),app=$('app'),sheet=$('sheet');
const esc=value=>String(value??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const names=['Reading Part 1','Reading Part 2','Reading Part 3','Reading Part 4','核心短语'];
const mark=w=>w.hot?'<span class="star">★ 高频</span>':'';
const origin=w=>w.id.startsWith("extra-")?"补充词汇 · "+esc(w.group):`${w.id.startsWith('p')?w.group:names[Number(w.group)-1]} · 第 ${w.page} 页 · #${w.id.split('-')[1]}`;
const b=(action,text,cls='plain',id='')=>`<button class="${cls}" data-do="${action}" data-id="${id}">${text}</button>`;
const big=(action,text)=>b(action,text+' <span aria-hidden="true">→</span>','primary');
const speaker='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l6-5v16l-6-5H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg>';
let lessons,s,a,words,archive=null,inLibrary=false,limit=40,rate=1;
const readers=$('readers');
let group,readerId,storageReady=true,bookOpen=false,drill=null;
const readerName=p=>p.name||'原有进度';
function warning(){ $('warning').textContent='设备没有保存学习记录。请检查浏览器的存储权限。'; }
const cloud=cloudProfiles(()=>lessons,(id,g)=>{
  group=g;
  if(id===readerId)loadReader(id);
},(id,text)=>{
  if(readerId!==id)return;
  $('cloudState').textContent=text;
  if($('profileStatus'))$('profileStatus').textContent=text;
});
function flushActive(){if(storageReady&&readerId)cloud.flush(readerId);}
function activity(){
  const now=Date.now();
  (s.activity??={})[Math.floor((now+28800000)/86400000)]=now;
}
function recordAttempt(id,mode,answer,ok){
  activity();
  (s.history??={})[crypto.randomUUID()]=[day(),id,mode,answer,ok];
}
function persist(){
  if(!storageReady)return false;
  try{save(localStorage,s,progressKey(readerId));cloud.schedule(readerId);return true;}
  catch{warning();return false;}
}
const activeName=()=>group.people.find(p=>p.id===readerId)?.name||'';
const race=contests(()=>s,persist,{
  name:activeName,
  credential:()=>cloud.ensure(readerId),
  limited:()=>cloud.limited(readerId),
  resolve:text=>joinName(roster(localStorage),readerId,text),
  register:name=>{
    if(!activeName())group=changeReader(localStorage,'rename',readerId,name);
  },
  changed(){updateHeader();updateTrail();flushActive();},
  edit:()=>showReaders(true)
});
$('installHint').hidden=!showInstallHint(navigator)||matchMedia('(display-mode: standalone)').matches;
function loadReader(id){
  checkListener(id);
  $('contest').close();$('round').close();
  const state=read(localStorage,progressKey(id));
  // A shared learner profile is never a management credential.
  if(state.race?.host)delete state.race;
  stop();sheet.close();readers.close();$('wall').close();$('toast').textContent='';
  expanded=false;readerId=id;s=state;a=null;rate=s.rate||1;
  drill=null;bookOpen=false;
  refreshDay();window.scrollTo(0,0);
  if(s.race)race.refresh();
}
function updateHeader(){
  const who=group.people.find(p=>p.id===readerId);
  $('cloudState').textContent=storageReady&&cloud.id(readerId)?cloud.message(readerId):'开始学习后自动同步';
  $('sharedHint').hidden=group.people.length<2;
  $('syncHint').hidden=!s.race;
  $('readerName').textContent=who?.name||'注册 / 恢复';
  $('reader').setAttribute('aria-label',(who?.name||'注册 / 恢复')+'，切换学习账号');
  const pending=listMistakes(s).filter(([,m])=>!m.passed).length;
  $('errorCount').hidden=!pending;
  $('errorCount').textContent=pending||'';
  $('errors').setAttribute('aria-pressed',String(bookOpen));
}
function showReaders(rename=false,alternate=false){
  if(!s||!persist())return;
  stop();playlist=[];
  if($('allWords'))playNext();
  group=roster(localStorage);
  const self=group.people.find(p=>p.id===readerId);
  const naming=rename||(!self.name&&!alternate);
  const limited=cloud.limited(readerId);
  readers.innerHTML=`<div class="row"><h2 id="readerTitle">今天谁来晨读？</h2><button class="link" type="button" data-back>关闭</button></div>
    ${transferForm()}
    <small>${group.people.length>1?'点名字切换账号。':''}${s.race&&naming?'改名会同步到其他设备，房间里仍显示加入时的小名。':'请用小名，不填真名或手机号。加入小组时会使用这个小名。'}</small>
    ${cloud.id(readerId)?`<section class="cloudPanel">
     <div class="row"><strong>学习进度</strong><small id="profileStatus">${cloud.message(readerId)}</small>
     <button type="button" class="link" data-sync>立即同步</button></div>
     ${limited?'<small>此设备可继续学习。请在原设备管理换机保护。</small>':`
      ${self.name&&s.avatar==null?'<button type="button" class="plain" id="setAvatar">选择换机头像</button>':''}
      <details id="backup"><summary>换机保护与备用 ID</summary>
       ${self.name?`<small>同学能看到你的小名和头像。打开保护后，换设备需要换机码或备用 ID，之前用头像进入的设备需重新验证。</small>
        <button class="plain" id="guard" type="button" aria-pressed="${cloud.guarded(readerId)}">${cloud.guarded(readerId)?'关闭换机保护':'开启换机保护'}</button>
        <button class="plain" id="issuePin" type="button">生成换机码</button><div id="issueResult" role="status"></div>`:''}
       <small>备用学习 ID 只交给家长保管。</small>
       <code id="privateID" hidden></code><div class="row">
       <button type="button" class="plain" data-reveal>查看 ID</button><button type="button" class="plain" data-copy>复制 ID</button></div>
      </details>`}
     </section>`:''}
    <details id="recover"><summary>备用方式 · 用学习 ID 恢复进度</summary>
    <form id="restore"><input id="learnCode" aria-label="学习 ID" placeholder="输入或粘贴学习 ID" maxlength="32" autocomplete="off" spellcheck="false" autocapitalize="characters" required>
     <button class="primary">恢复</button></form><small>原来的档案会保留，恢复后自动切换。</small><span role="alert" id="restoreError"></span></details>
    <div class="people">${group.people.map(p=>{
      const record=p.id===readerId?s:read(localStorage,progressKey(p.id));
      const n=record.badges?Object.keys(record.badges).length:record.next;
      return `<button class="person" data-person="${esc(p.id)}" aria-pressed="${p.id===readerId}">${record.avatar!=null?avatar(record.avatar):''}<span><strong>${esc(readerName(p))}</strong><small>已读 ${record.next} 篇 · ${n} 枚徽章</small></span><span>${p.id===readerId?'正在用':'进入 →'}</span></button>`;
    }).join('')}</div>
    <form id="signup" data-operation="${naming?'rename':'create'}">
    <label for="nickname">${naming?self.name?'修改我的昵称':'第一次学习？注册新昵称':'注册新账号'}</label>
    <input id="nickname" maxlength="24" placeholder="输入昵称" autocomplete="off" value="${rename?esc(self.name):''}">
    <button class="primary">${naming?'保存昵称':'注册并进入'}</button></form>
    <small>${naming?'换设备请用上方「找回原来的进度」。只填昵称不会同步旧账号。':'新账号从第一篇开始，每个人有自己的错题本。'}</small>
    <div id="accountError" role="alert"></div>
    <button type="button" class="link" ${limited?'hidden':''} data-mode>${naming?'另建账号，从头学':'修改当前昵称'}</button>`;
  mountTransfer(readers,cloud,readerId,g=>{group=g;loadReader(g.active);flushActive();});
  if($('setAvatar'))$('setAvatar').onclick=()=>{
    const grid=$('pair').querySelector('.portraitGrid').cloneNode(true);
    grid.querySelectorAll('input').forEach(el=>{el.name='pickAvatar';el.required=false;});
    grid.onchange=e=>{s.avatar=Number(e.target.value);persist();flushActive();showReaders();};
    $('setAvatar').replaceWith(grid);
  };
  if(!readers.open)readers.showModal();
  readers.scrollTop=0;
}
$('reader').onclick=()=>showReaders();
function selectReader(op,name='',id=readerId){
  try{
    if(!persist())throw Error('请先检查浏览器的存储权限。');
    const g=changeReader(localStorage,op,id,name);
    group=g;
    loadReader(g.active);flushActive();
  }catch(err){$('accountError').textContent=err.name==='Error'?err.message:'没有保存成功，请检查浏览器的存储权限。';}
}
readers.addEventListener('close',()=>{
  if($('privateID'))$('privateID').textContent='';
  if($('learnCode'))$('learnCode').value='';
});
readers.addEventListener('submit',async e=>{
  e.preventDefault();
  if(e.target.id==='restore'){
    const button=e.target.querySelector('button');
    if(button.disabled)return;
    button.disabled=true;button.textContent='恢复中';
    try{
      const g=await cloud.restore($('learnCode').value);
      group=g;loadReader(g.active);flushActive();
    }catch(err){
      if($('restoreError'))$('restoreError').textContent=err.message;
    }finally{button.disabled=false;button.textContent='恢复';}
    return;
  }
  selectReader(e.target.dataset.operation,$('nickname').value);
});
readers.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if(!btn)return;
  if(btn.hasAttribute('data-sync'))return flushActive();
  if(btn.hasAttribute('data-reveal')||btn.hasAttribute('data-copy')){
    const box=$('privateID'),id=formatID(cloud.id(readerId));
    if(btn.hasAttribute('data-copy')&&navigator.clipboard){
      navigator.clipboard.writeText(id).then(()=>btn.textContent='已复制').catch(()=>{box.textContent=id;box.hidden=false;});
      return;
    }
    box.hidden=!box.hidden;
    box.textContent=box.hidden?'':id;
    readers.querySelector('[data-reveal]').textContent=box.hidden?'查看 ID':'隐藏 ID';
    return;
  }
  if(btn.hasAttribute('data-back'))readers.close();
  if(btn.hasAttribute('data-mode'))showReaders($('signup').dataset.operation==='create',true);
  if(btn.dataset.person)selectReader('switch','',btn.dataset.person);
});
window.addEventListener('storage',e=>{
  if(!s||!storageReady)return;
  if(e.key===rosterKey){
    group=roster(localStorage);readers.close();updateHeader();
  }else if(e.key===progressKey(readerId)&&e.newValue){
    loadReader(readerId);
  }
});
function refreshDay(){
  if(!s||!words||a?.date===day())return;
  $('round').close();
  $('wall').close();
  stop();sheet.close();archive=null;inLibrary=false;bookOpen=false;drill=null;
  panel=null;a=openDay(s,lessons,day());collect(s,lessons,day());routeWeek=weekOf(a.idx??Math.min(s.next,lessons.length-1));persist();render();
}
async function init(){
  const [rows,stories,clips]=await courseData();
  lessons=stories;
  words=prepare(rows,lessons);
  ({themes,rounds}=course(lessons,words));
  setAudio(clips,lessons);
  try{
    group=roster(localStorage);
    read(localStorage,progressKey(group.active));
  }catch(error){
    // Never replace a damaged profile with a fresh snapshot.
    if(error.name!=='SecurityError')throw error;
    storageReady=false;readerId=first;group={people:[{id:first,name:''}]};
    s=fresh();warning();refreshDay();
  }
  if(storageReady)loadReader(group.active);
  for(const button of document.querySelectorAll('header button'))button.disabled=false;
  window.petOpening.ready();
  if(storageReady)for(const person of group.people)cloud.schedule(person.id,person.id===readerId);
}
init().catch(()=>{
  if($('startup'))window.petOpening.failed('故事暂时打不开。请检查网络后重试，保留浏览器里的学习记录。');
  else $('warning').textContent='同步暂时中断，请保留这台设备上的学习记录。';
});
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)refreshDay();
  else if(readers.open)readers.close();
  if(document.hidden&&storageReady&&readerId)cloud.savePending(readerId);
  else flushActive();
});
window.addEventListener('online',()=>{if(storageReady&&group)for(const p of group.people)cloud.schedule(p.id,true);});
window.addEventListener('pagehide',()=>storageReady&&readerId&&cloud.savePending(readerId));
setInterval(()=>{if(!document.hidden&&document.hasFocus())flushActive();},600000);
window.addEventListener('pageshow',refreshDay);
function updateTrail(){
  if(!$('trail'))return;
  const left=document.querySelector('#taskList:not([hidden]) .lane')?.scrollLeft;
  $('trail').innerHTML=dashboard(s,lessons,routeWeek,expanded,themes);
  const weeks=document.querySelector('.weeks'),active=weeks.querySelector('[aria-pressed=true]');
  if(expanded&&active)weeks.scrollLeft=active.offsetLeft-weeks.firstElementChild.offsetLeft-(weeks.clientWidth-active.offsetWidth)/2;
  race.drawSwim();
  const lane=document.querySelector('.lane'),current=lane.querySelector('[aria-current=step]');
  if(left!==undefined)lane.scrollLeft=left;
  else if(current)lane.scrollLeft=current.offsetLeft-lane.firstElementChild.offsetLeft-20;
  else if(s.next>=lessons.length)lane.scrollLeft=lane.scrollWidth;
}
function vocab(){
  const log=s.listening[a.idx];
  return `<section class="paper page"><div class="row"><h1>听一听，跟着读</h1><button class="primary" id="allWords" data-do="allWords">依次播放</button></div>
  <p id="vocabHint" ${a.ids.every(id=>log?.words[id])?'hidden':''}>点一个词听发音。每个词播完会自动打勾。</p>
  <div class="vocab">${a.ids.map(id=>`<button data-do="speak" data-id="${id}" class="${log?.words[id]?'heard':''}"><b>${esc(words.get(id).en)}</b><small>${esc(words.get(id).zh)}</small><span>${log?.words[id]?'✓ 已听':'▶ 听发音'}</span></button>`).join('')}</div>
  <small id="wordAudio" role="status"></small>
  <div class="end">${b('task','听读故事','plain','story')}${big('read',a.stage==='read'?'去练习':'继续学习')}</div></section>`;
}
$('listenOpen').onclick=()=>{
  if(!s)return;
  stop();playlist=[];
  if($('allWords'))playNext();
  openListening(s,lessons,words,day(),readerId);
};
function playNext(){
  document.querySelectorAll('.vocab button').forEach(btn=>btn.classList.toggle('playing',btn.dataset.id===playlist[0]));
  if(playlist.length)pronounce(words.get(playlist[0]));
  if($('allWords'))$('allWords').textContent=playlist.length?'停止播放':'依次播放';
}
document.addEventListener('pet-heard',({detail:{index,word}})=>{
  if(index===a.idx&&a.ids.length)heard(s,index);
  else if(word&&a.ids.includes(word))heard(s,a.idx,word);
  else return;
  activity();persist();updateTrail();
  if($('vocabHint')&&a.ids.every(id=>s.listening[a.idx]?.words[id]))$('vocabHint').hidden=true;
  if(word&&playlist[0]===word){
    const btn=document.querySelector('.vocab .playing');
    if(btn){btn.classList.add('heard');btn.querySelector('span').textContent='✓ 已听';}
    playlist.shift();playNext();
  }
});
function goTask(key){
  const p=journey(s,lessons);
  panel=null;archive=null;
  if(key==='story'||key==='words')panel=key;
  else if(key==='write'&&!p.complete)panel='write';
  else if(key==='rate'){
    const missing=p.tasks.find(t=>!t.done);
    if(missing)return goTask(missing.key);
    if(a.solved&&a.pos<a.queue.length)advance(a);
    if(!p.complete)a.stage='rate';
  }else if(!p.complete&&['review','recall','gap'].includes(key)){
    if(p.tasks.find(t=>t.key===key)?.done)panel=key;
    else focusGroup(a,key);
  }else if(p.complete&&['write','review','recall','gap'].includes(key))panel=key;
  commit();$('work').scrollIntoView({block:'start'});
}
function recapTask(key){
 const review=key==='todayWords';
 const ids=review?readToday(s,a.date).flatMap(i=>lessons[i].ids):a.queue.filter(k=>groupOf(a,k)===key);
 return `<section class="paper page"><h2>${review?'复习今天的词':'已完成'}</h2>
 ${key==='write'?`<p>${esc(a.draft||'已完成口头造句')}</p>`:`<ul>${ids.map(k=>`<li>${esc(words.get(k).en)}　${esc(words.get(k).zh)}${b('word','复习','plain',k)}</li>`).join('')}</ul>`}
 ${b('home','回到晨读')}</section>`;
}
function story(index){
  const l=lessons[index];
  return `<article class="paper">
  <div class="cover" style="background:${sky(index)}"><div><span class="tag">DAY ${String(index+1).padStart(2,'0')}　/　${String(lessons.length).padStart(2,'0')}</span>
  <h1 lang="en">${l.title}</h1><strong class="zhTitle" ${s.hideZh?'hidden':''}>${esc(l.titleZh)}</strong><p>${l.question}</p></div>${scene(index,l)}</div>
  <div class="page">
    <div class="tools"><button class="primary" id="say" data-do="play"><span aria-hidden="true">▶</span> 播放跟读</button>
    <select aria-label="朗读语速" id="speed">${[.7,.85,1].map(r=>`<option value="${r}" ${r===rate?'selected':''}>${r}× ${r===1?'原速':r===.85?'跟读':'慢读'}</option>`).join('')}</select>
    ${b('restart','↻ 重播','link')}
    <button type="button" class="plain" id="zhSwitch" data-do="bilingual" aria-pressed="${!s.hideZh}">${s.hideZh?'显示中文':'隐藏中文'}</button>
    <small id="audioStatus">点亮色词看释义</small></div>
    <div class="story${s.hideZh?'':' paired'}" lang="en">${l.lines.map((line,i)=>`${i===0?'<p>':i===Math.ceil(l.lines.length/2)?'</p><p>':''}<span class="sentence">${esc(line).replace(/\[([\w-]+)\]/g,(_,id)=>b('word',esc(words.get(id).en),'word',id))}<span class="meaning" lang="zh-CN">${esc(l.zh[i])}</span></span> `).join('')}</p></div>
    <div class="end">${archive!==null?b('home','回到晨读'):`<small>自己读一遍，再合上故事练回忆。</small>${b('task','跟读目标词','plain','words')+big('read',a.stage==='read'?'去练习':'继续学习')}`}</div>
  </div></article>`;
}
function detail(id){
  stop();
  const w=words.get(id);
  sheet.innerHTML=`<div class="row"><small>${origin(w)} ${mark(w)}</small>${b('close','关闭')}</div>
    <h2 id="wordTitle" lang="en">${esc(w.en)}</h2><p>${esc(w.zh)}</p>
    ${w.example?`<blockquote lang="en">${esc(w.example)}<span class="translation" lang="zh-CN">${esc(w.exampleZh)}</span></blockquote>`:''}
    <div class="row">${b('listen',speaker+' 听发音','primary',id)}${w.example?b('example','听例句','plain',id):''}</div><small id="wordAudio"></small>`;
  sheet.showModal();
}
function quiz(){
  const q=drill||a;
  const id=drill?.id||a.queue[a.pos],w=words.get(id),gap=(drill?.mode||kind(s,id,words))==='gap',review=!a.ids.includes(id);
  return `<div class="paper page exercise"><div class="row"><span class="tag">${drill?'错题再练':(review?'到期复习':'新词回忆')+' · '+(a.pos+1)+' / '+a.queue.length}</span>${drill?b('book','返回错题本','link'):(q.solved||q.hint?'':b('help','看提示','link'))}</div>
    <h1>${gap?'把故事里的空补上':'看中文，想英文'}</h1>
    <div class="cue">${gap?`<p lang="en">${esc(w.blank)}</p>`:''}<p class="${gap?'note':''}">${esc(w.zh)}</p></div>
    <form id="answerForm"><input id="answer" type="text" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" lang="en" placeholder="${w.en.includes(' ')?'输入英文短语':'输入英文单词'}" maxlength="100" aria-label="英文答案" value="${esc(q.typed)}" ${q.solved?'disabled':''}>
    <button class="primary">${q.solved?(drill?'回错题本':'下一步 →'):'检查答案'}</button></form>
    <p id="feedback" role="status" class="${q.solved?'positive':''}">${q.solved?'答对了！ '+esc(w.example)+'<span class="translation">'+esc(w.exampleZh)+'</span>':q.hint?'提示 · '+w.en.split(' ').map(t=>t[0]+' _'.repeat(t.length-1)).join('　'):''}</p>
    <div class="row">${q.solved?b('example',speaker+' 听例句','plain',id):b('reveal','查看答案再试','link')}</div>
  </div>`;
}
function write(){
  const l=lessons[a.idx];
  return `<div class="paper page exercise"><span class="tag">今天我来说</span><h1>挑一个词，自己造句</h1>
  <p>${l.prompt}</p><div class="chips">${a.ids.map(id=>b('choose',words.get(id).en,a.choice===id?'primary':'plain',id)).join('')}</div>
  <p class="note">可以这样开头　<span lang="en">${l.starter}</span>　${esc(l.starterZh)}</p>
  <textarea id="draft" lang="en" rows="3" aria-label="我的英文例句" placeholder="写一句话，也可以用键盘上的麦克风听写。" maxlength="500">${esc(a.draft)}</textarea>
  <p id="feedback" role="status"></p>
  <div class="row"><small>可以先说一遍，再输入或听写。</small>${big('typed','保存句子')}</div>
  <small>只检查是否用到了所选词，语法请自己再读一遍。</small></div>`;
}
function rateWords(){
  const missing=journey(s,lessons).tasks.find(t=>!t.done);
  return `<div class="paper page exercise"><span class="tag">最后一步</span><h1>哪些词还想再练？</h1>
    <p>点右边的按钮切换。答错或看过提示的词，明天会再见。</p>
    <ul>${a.queue.map(id=>{
      const w=words.get(id);
      return `<li><div><strong lang="en">${esc(w.en)}</strong><small>${esc(w.zh)}</small></div>${b('rate',a.again[id]?'明天再练':'记住了',a.again[id]?'again':'plain',id)}</li>`;
    }).join('')}</ul><div class="end"><small>记住的词按第 1、2、4、7、14 天复习。</small>${!missing?big('finish','提交自评'):b('task','还差 · '+missing.title,'primary','rate')}</div></div>`;
}
function completed(){
  const next=Math.min(...Object.values(s.items).map(i=>i.due??Infinity));
  const count=Object.values(s.items).filter(i=>i.due===day()+1).length;
  const recap=count?'明天复习 '+count+' 个词。':isFinite(next)?(next-day())+' 天后还有复习。':'这轮复习已经结束。';
  const order=completedOrder(s);
  const today=readToday(s,a.date);
  const newWords=today.reduce((n,i)=>n+lessons[i].ids.length,0);
  const upcoming=lessons[a.paused?a.idx:firstUnread(s,lessons)];
  return `<div class="paper page exercise"><span class="tag">累计已读 ${s.next} / ${lessons.length} 篇故事</span>
  <h1>${a.stage==='rest'?'今天没有到期的词':'晨读完成！'}</h1>
  ${today.length?`<p>今天读了 ${today.length} 篇 · 学了 ${newWords} 个新词</p>`:''}
  ${atLimit(s,a.date)?`<section class="extraLesson">
    <strong>今天学得真棒！明天再来吧。</strong>
    <small>今天的两课都学完了，可以休息，也可以回顾一下学过的词。</small>
    <div class="tools">${b('todayWords','复习今天的词','primary')}${b('browse','浏览词库')}</div>
  </section>`:upcoming&&a.idx!==null?`<section class="row extraLesson"><div>
    <strong>${a.paused?'进度已保存，下次接着读吧。':'今天的内容学完啦，还想再学一课吗？'}</strong>
    <small>《${esc(upcoming.titleZh)}》 · ${upcoming.ids.length} 个新词 · ${a.paused?'随时可以继续':'每天最多两课，也可以明天读'}</small></div>
    ${a.paused?big('resumeExtra','继续加学'):big('extra','再学一课')}</section>`:''}
  <p>${recap}${upcoming?'':'新故事会继续更新，你也可以重读喜欢的篇目。'}</p>
  <ul>${order.map((idx,i)=>`<li><div><strong lang="en">${esc(lessons[idx].title)}</strong><small>${esc(s.writes[i]?.text||lessons[idx].question)}</small></div>${b('archive','重读','plain',idx)}</li>`).reverse().join('')}</ul></div>`;
}
function notebook(){
  const list=listMistakes(s),pending=list.filter(([,m])=>!m.passed);
  return `<section class="paper page exercise notebook"><div class="row"><h1>我的错题本</h1>${b('home','回到晨读')}</div>
    <p>${!list.length?'还没有错题。答错的词会自动记在这里。':`待订正 ${pending.length} 个，已订正 ${list.length-pending.length} 个。再练答对后会保留记录，不影响每日复习。`}</p>
    <ul>${list.map(([id,m])=>{
      const w=words.get(id),d=new Date(m.date*86400000);
      return `<li><div><small>${m.passed?'已订正':'待订正'} · 答错 ${m.count} 次 · ${d.getUTCMonth()+1} 月 ${d.getUTCDate()} 日</small>
       <strong>${esc(w.zh)}</strong>
       <small>上次写成 <span lang="en">${esc(m.last)}</span></small>
       ${b('word','查看正确答案','link',id)}</div>${b('retry','再练一次',m.passed?'plain':'primary',id)}</li>`;
    }).join('')}</ul></section>`;
}
function openBook(){
  inLibrary=false;archive=null;bookOpen=true;drill=null;
  render();window.scrollTo(0,0);
}
$('errors').onclick=()=>{if(!a)return;if(bookOpen&&!drill){bookOpen=false;render();}else openBook();};
function render(){
  playlist=[];stop();
  updateHeader();
  $('library').innerHTML=inLibrary?'回到晨读':libraryLabel;
  if(inLibrary)return library();
  if(bookOpen){app.innerHTML=drill?quiz():notebook();return;}
  if(archive!==null){
    const done=completedOrder(s).includes(archive);
    const choose=!done&&a.stage==='done'&&a.idx!==null&&!atLimit(s,a.date);
    app.innerHTML=`<div class="row"><strong>${done?'重读':'提前看故事 · 不改变学习记录'}</strong>
      ${choose?b('extra','加学这一课','primary',archive):''}${b('home','回到晨读')}</div>`+story(archive);
    return;
  }
  const view=panel||a.stage;
  const renderWork={story:()=>story(a.idx),words:vocab,read:()=>story(a.idx),quiz,write,rate:rateWords,rest:completed,done:completed};
  const capped=atLimit(s,a.date);
  const html=panel==='todayWords'?recapTask(panel):a.paused||capped?completed():panel==='write'&&(a.composed||journey(s,lessons).complete)?recapTask('write'):renderWork[view]?.()??recapTask(view);
  const breakBar=!capped&&a.extra&&!a.paused&&a.stage!=='done'?
    `<div class="row extraLesson"><strong>今天已完成 · 这课可以随时停</strong>${b('pauseExtra','今天先到这里')}</div>`:'';
  app.innerHTML='<div id="trail"></div><div id="work">'+breakBar+html+'</div>';
  updateTrail();
}
function commit(top=false){
  persist();render();
  if(top){if($('work')&&!['read','rest','done'].includes(a.stage))$('work').scrollIntoView();else window.scrollTo(0,0);}
}
const libraryLabel=$('library').innerHTML;
function library(){
  app.innerHTML=`<section class="paper page bank"><div class="row"><h1>全部词库</h1>${b('home','回到晨读')}</div>
  <p>Reading 四个部分共 770 条，核心短语 429 条。星号沿用原资料。${words.size>1199?"另有补充词汇 "+(words.size-1199)+" 条。":""}</p>
  <div class="filters"><input type="search" id="search" placeholder="查英文或中文" aria-label="查英文或中文">
  <select id="part" aria-label="资料分类"><option value="">全部分类</option>${names.map((name,i)=>`<option value="${i===4?'p':'r'+(i+1)}">${name}</option>`).join('')}${words.size>1199?'<option value="extra-">补充词汇</option>':''}</select>
  <select id="topic"  aria-label="短语分组"><option value="">短语分组</option>${[...new Set([...words.values()].filter(w=>w.id.startsWith('p')).map(w=>w.group))].map(g=>`<option>${esc(g)}</option>`).join('')}</select>
  <label><input type="checkbox" id="hot"> 只看高频</label></div>
  <p id="found" role="status"></p><ul id="results"></ul><div id="more"></div></section>`;
  limit=40;search();
}
function search(){
  const query=normalize($('search').value),part=$('part').value,group=$('topic').value;
  const list=[...words.values()].filter(w=>w.id.startsWith(part)&&(!group||w.group===group)&&(!$('hot').checked||w.hot)&&normalize(w.en+' '+w.zh).includes(query));
  $('found').textContent='找到 '+list.length+' 条';
  $('results').innerHTML=list.slice(0,limit).map(w=>`<li><div><strong lang="en">${esc(w.en)}</strong> ${mark(w)}<p>${esc(w.zh)}</p><small>${origin(w)}</small></div>${b('word','查看','plain',w.id)}</li>`).join('');
  $('more').innerHTML=limit<list.length?b('more','再看 40 条'):'';
}
$('library').onclick=()=>{if(!a)return;archive=null;drill=null;bookOpen=false;inLibrary=!inLibrary;commit(true);};
document.addEventListener('input',e=>{
  const {id,value}=e.target;
  if(id==='answer'){(drill||a).typed=value;if(!drill)persist();}
  if(id==='draft'){a.draft=value;a.composed=false;persist();updateTrail();}
  if(id==='search'){limit=40;search();}
});
document.addEventListener('change',e=>{
  const {id,value}=e.target;
  if(id==='speed'){rate=s.rate=Number(value);rateChanged();persist();}
  if(['part','hot','topic'].includes(id)){
    if(id==='topic' && value)$('part').value='p';
    if(id==='part' && value!=='p')$('topic').value='';
    limit=40;search();
  }
});
// Repeated taps on the same unchanged wrong answer count as one attempt.
const submitted=new WeakMap();
function repeated(form,value){
 const last=submitted.get(form),now=performance.now();
 if(last?.value===value&&now-last.time<550)return true;
 submitted.set(form,{value,time:now});return false;
}
app.addEventListener('submit',e=>{
  e.preventDefault();
  if(a.date!==day())return refreshDay();
  const q=drill||a;
  if(q.solved){if(drill)return openBook();advance(a);commit(true);return;}
  const id=drill?.id||a.queue[a.pos],w=words.get(id);
  if(!normalize($('answer').value)){$('feedback').textContent='试着写下你想到的英文。';return;}
  if(repeated(e.target,$('answer').value))return;
  const right=correct($('answer').value,w.en);
  recordAttempt(id,drill?'retry':kind(s,id,words),$('answer').value,right);
  if(right){
    q.solved=true;
    if(drill)s.mistakes[id].passed=true;
    commit();
  }
  else{
    if(!drill){a.again[id]=true;(a.missed??={})[id]=true;}
    mistake(s,id,$('answer').value,day(),drill?.mode||kind(s,id,words));
    persist();updateHeader();updateTrail();
    $('feedback').textContent='再试一次。首字母是 '+w.en[0].toUpperCase()+'，共 '+w.en.split(' ').length+' 个单词。';
    $('answer').select();
  }
});
sheet.addEventListener('close',stop);
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-do]');
  if(!button||!a)return;
  if(a.date!==day())return refreshDay();
  const {do:action,id}=button.dataset;
  switch(action){
    case 'expand':expanded=!expanded;updateTrail();return;
    case 'week':routeWeek=Number(id);updateTrail();document.querySelector('.lane').scrollLeft=0;return;
    case 'room':stop();if(persist())race.show();return;
    case 'challenge':stop();showRound(Number(id));return;
    case 'copyCard':{
      const card=$('cardText');
      navigator.clipboard?.writeText(card.textContent).then(()=>{button.textContent='已复制';}).catch(()=>{button.textContent='长按文字复制';});
      if(!navigator.clipboard)button.textContent='长按文字复制';
      return;
    }
    case 'badges':$('wall').innerHTML=wall(s,lessons);$('wall').showModal();return;
    case 'closeWall':$('wall').close();return;
    case 'todayWords':panel='todayWords';break;
    case 'browse':$('library').click();return;
    case 'extra':
      if(!startExtra(s,lessons,day(),id?Number(id):undefined))return;
      a=s.session;routeWeek=weekOf(a.idx);expanded=false;panel=null;archive=null;
      break;
    case 'pauseExtra':case 'resumeExtra':
      if(!a.extra||a.stage==='done')return;
      a.paused=action==='pauseExtra';panel=null;expanded=false;
      break;
    case 'node':
      if(atLimit(s,a.date)&&!completedOrder(s).includes(Number(id))){
        panel=null;expanded=false;break;
      }
      if(Number(id)===a.idx&&a.stage!=='done'){delete a.paused;return goTask('story');}
      panel=null;archive=Number(id);break;
    case 'task':return goTask(id);
    case 'allWords':
      stop();playlist=playlist.length?[]:[...a.ids];playNext();return;
    case 'speak':playlist=[id];playNext();return;
    case 'home':panel=null;inLibrary=false;archive=null;bookOpen=false;drill=null;break;
    case 'book':return openBook();
    case 'retry':drill={id,mode:s.mistakes[id].mode};render();window.scrollTo(0,0);return;
    case 'bilingual':{
      s.hideZh=!s.hideZh;
      document.querySelector('.story').classList.toggle('paired',!s.hideZh);
      document.querySelector('.zhTitle').hidden=s.hideZh;
      button.textContent=s.hideZh?'显示中文':'隐藏中文';
      button.setAttribute('aria-pressed',String(!s.hideZh));
      persist();return;
    }
    case 'more':limit+=40;search();return;
    case 'archive':archive=Number(id);break;
    case 'close':sheet.close();return;
    case 'listen':pronounce(words.get(id));return;
    case 'example':pronounce(words.get(id),true);return;
    case 'play':case 'restart':
      if(archive===null&&!a.started){a.started=true;persist();updateTrail();}
      toggle(archive??a.idx,action==='restart');return;
    case 'word':detail(id);return;
    case 'read':
      if(a.stage==='rate'&&!journey(s,lessons).ready)return goTask('rate');
      panel=null;if(a.stage==='read')a.stage='quiz';break;
    case 'help':case 'reveal':{
      if(drill){detail(drill.id);return;}
      const k=a.queue[a.pos]; if(a.solved)return;
      a.hint=true;a.again[k]=true;(a.missed??={})[k]=true;commit();
      if(action==='reveal')detail(k);
      return;
    }
    case 'choose':if(a.choice!==id)a.composed=false;a.choice=id;commit();return;
    case 'typed':{
      const target=words.get(a.choice).en;
      const tokens=normalize(a.draft).split(/[^a-z'-]+/).filter(Boolean);
      if(tokens.length<=target.split(' ').length || !(' '+tokens.join(' ')+' ').includes(' '+target+' ')){
        $('feedback').textContent='试着用 '+target+' 的原形写一句完整的话。';return;
      }
      recordAttempt(a.choice,'sentence',a.draft,true);
      a.composed=true;a.oral=false;panel=null;
      if(a.solved)advance(a);
      a.stage=a.pos===a.queue.length?'rate':'quiz';break;
    }
    case 'rate':a.again[id]=!a.again[id];commit();return;
    case 'finish':{
      if(button.disabled||!finish(s,day(),lessons))return;
      button.disabled=true;
      activity();
      const won=collect(s,lessons,day());
      if(a.idx!==null&&a.composed)race.submit(dailyResult(a));
      if(a.idx===null&&s.next<lessons.length){
        a=openDay(s,lessons,day());routeWeek=weekOf(a.idx);panel=null;
      }
      if(won.length){
        clearTimeout(celebration);
        $('toast').textContent='获得新徽章！ '+won.map(v=>v.name).join(' · ');
        celebration=setTimeout(()=>$('toast').textContent='',4200);
      }
      break;
    }
    default:return;
  }
  commit(true);
  if(action==='finish')flushActive();
});

const roundDialog=$('round');
function showRound(w){
 s.rounds??={};
 const state=s.rounds[w]??={pos:0,right:0};
 const qs=rounds[w];
 roundDialog.dataset.week=w;
 roundDialog.innerHTML=`<div class="row"><strong>第 ${w+1} 周挑战</strong><button class="link" data-round="close">返回</button></div>
 ${state.done&&!state.replay?`<h2>完成挑战 · ${state.right*2} / 10 分</h2>
 <p>首次答对 ${state.right} 题。再练不会改变比赛成绩。</p><button class="primary" data-round="again">再练一次</button>`:
 `<small>${state.replay?'再练不计分':'每题首次答对得 2 分'} · ${state.pos+1} / 5</small>
 <div class="cue"><span lang="en">${qs[state.pos][1]}</span><small>${esc(words.get(qs[state.pos][0]).zh)}</small></div>
 <form id="roundForm"><input required aria-label="挑战答案" maxlength="90" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false">
 <button class="primary">检查</button></form>
 <p role="status"></p><button class="link" data-round="hint">看答案再试</button>`}`;
 if(!roundDialog.open)roundDialog.showModal();
}
roundDialog.addEventListener('click',e=>{
 const op=e.target.dataset.round,w=Number(roundDialog.dataset.week),r=s.rounds[w];
 if(op==='close')roundDialog.close();
 if(op==='again'){Object.assign(r,{pos:0,replay:true,miss:false});persist();showRound(w);}
 if(op==='hint'){
  r.miss=true;persist();
  roundDialog.querySelector('[role=status]').textContent='再写一次 · '+words.get(rounds[w][r.pos][0]).en;
 }
});
roundDialog.addEventListener('submit',e=>{
 e.preventDefault();
 const w=Number(roundDialog.dataset.week),r=s.rounds[w],input=e.target.querySelector('input');
 if(!normalize(input.value)||repeated(e.target,input.value))return;
 const right=correct(input.value,words.get(rounds[w][r.pos][0]).en);
 recordAttempt(w,'week',input.value,right);
 if(!right){
  r.miss=true;persist();input.select();
  roundDialog.querySelector('[role=status]').textContent='再想一想，也可以看答案后重试。';return;
 }
 if(!r.miss&&!r.replay)r.right++;
 r.miss=false;
 if(++r.pos===5){
  if(!r.done){
   r.done=true;race.submit({type:'week',n:w+1,right:r.right});
  }
  r.replay=false;updateTrail();
 }
 persist();showRound(w);
});
