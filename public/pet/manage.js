import {detailRows,report} from './analytics.js';
import {api,ranks} from './contest.js?v=sync4';
const panel=document.getElementById('contest');
function load(){
 const params=new URLSearchParams(location.hash.slice(1));
 history.replaceState(null,'',location.pathname);
 return {code:params.get('room'),adminKey:params.get('key')};
}
let credentials=load(),board,busy=false,period='total',expiry,interval;
let stats,loading=false,sort='total';
async function refreshStats(){
 if(loading||!credentials||!board)return;
 loading=true;
 const note=panel.querySelector('#statsNote');
 note.textContent='正在核对房间成绩和档案…';
 try{
  const result=await api({op:'analytics',...credentials});
  if(!credentials)return;
  stats=result;
  panel.querySelector('#metrics').innerHTML=report(stats,sort);
  const now=new Date(Date.now()+28800000).toISOString().slice(11,16);
  note.textContent='北京时间 '+now+' 更新';
 }catch(err){
  if(!credentials)return;
  if(err.status===403)return lock();
  note.textContent=(stats?'仍显示上次的统计。':'')+'暂时连不上，请点「更新统计」重试。';
 }finally{loading=false;}
}
function lock(message='请使用家长保存的完整管理链接。'){
 credentials=null;board=null;stats=null;
 clearTimeout(expiry);clearInterval(interval);
 panel.textContent=message;
}
function reset(){
 clearTimeout(expiry);
 expiry=setTimeout(()=>lock('管理页已锁定，请重新打开私密链接。'),300000);
}
function render(){
 panel.querySelector('[data-race=visibility]').textContent=board.hideScores?'向同学开放榜单和泳道':'向同学隐藏榜单和泳道';
 panel.querySelector('#ranks').innerHTML=ranks(board,period);
 for(const b of panel.querySelectorAll('.filters button'))b.setAttribute('aria-pressed',String(b.dataset.race===period));
}
function show(){
 panel.innerHTML=`<div class="row"><h2>家长组织台</h2><button class="plain" data-race="exit">退出管理</button></div>
  <div class="row roomCode"><div>房间码 <strong>${board.code}</strong><small>只把这 8 位房间码告诉同学</small></div>
  <button class="plain" data-race="refresh">刷新</button></div>
  <small>建房日期 ${new Date(board.start*86400000).toISOString().slice(0,10)} · 离开页面或 5 分钟无操作后，请重新打开私密链接。</small>
  <section id="analysis"><div class="row"><h2>学习统计</h2><button class="plain" data-race="stats">更新统计</button></div>
   <small id="statsNote"></small><div id="metrics"></div>
  </section>
  <h2>同学榜单</h2><button class="plain" data-race="visibility"></button>
  <div class="row filters"><button data-race="today">今日榜</button><button data-race="week">本周榜</button><button data-race="total">累计总榜</button></div>
  <div id="ranks"></div><div role="status"></div>
  <button class="link" data-race="leave">结束比赛并清空房间</button><div id="confirm"></div>`;

 reset();
}
async function request(op){
 if(busy||!credentials)return;
 busy=true;
 try{
  const result=await api({op,...credentials,...(op==='visibility'?{hideScores:!board.hideScores}:{})});
  if(!credentials)return;
  if(op==='close')return lock('比赛已结束，房间已清空。');
  const first=!board;
  board=result;
  if(first){show();refreshStats();}
  render();
  panel.querySelector('[role=status]').textContent='已同步 · 点刷新查看最新进度';
 }catch(err){
  if(credentials)lock(err.status===403?undefined:'云端暂时无法同步，请保留私密链接，稍后再查看。');
 }finally{busy=false;}
}
panel.addEventListener('click',e=>{
 const button=e.target.closest('button');
 const op=button?.dataset.race;
 if(board)reset();
 if(stats&&button?.dataset.sort){
  sort=button.dataset.sort;
  panel.querySelector('#analysis tbody').innerHTML=detailRows(stats,sort);
  for(const b of panel.querySelectorAll('[data-sort]'))b.setAttribute('aria-pressed',String(b.dataset.sort===sort));
  return;
 }
 if(!board||!op)return;
 if(op==='stats')return refreshStats();
 if(op==='visibility')return request(op);
 if(op==='exit')return lock('已退出管理。');
 if(op==='refresh'){refreshStats();return request('manage');}
 if(op==='leave')panel.querySelector('#confirm').innerHTML='<p>将删除全部成员和成绩，无法恢复。</p><button class="plain" data-race="cancel">取消</button> <button data-race="confirm">确认清空</button>';
 if(op==='cancel')panel.querySelector('#confirm').replaceChildren();
 if(op==='confirm')return request('close');
 if(['today','week','total'].includes(op)){period=op;render();}
});
window.addEventListener('pagehide',()=>lock());
document.addEventListener('visibilitychange',()=>{if(document.hidden)lock();});
if(!/^[A-HJ-NP-Z2-9]{8}$/.test(credentials.code)||!/^[a-f0-9]{64}$/.test(credentials.adminKey))lock();
else request('manage');
// Pasting another private link into this same tab can be a fragment-only navigation.
window.addEventListener('hashchange',()=>{if(location.hash)location.reload();});
