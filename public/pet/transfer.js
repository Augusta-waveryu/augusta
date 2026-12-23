import {avatarNames,avatar} from './avatars.js';
export function transferForm(){
 return `<details id="transfer"><summary>换设备 · 找回原来的进度</summary>
 <small>在原设备点右上角昵称，选「生成换机码」。在这里填原昵称、选同一个头像，输入 6 位码。</small>
 <form id="pair">
 <label>原来的昵称<input name="name" maxlength="24" autocomplete="off" required></label>
 <fieldset><legend>我的头像　<span id="pairIcon"></span></legend>
 <div class="portraitGrid">${avatarNames.map((label,i)=>`<label><input type="radio" name="icon" aria-label="${label}" value="${i}" required><span>${avatar(i)}</span></label>`).join('')}</div>
 </fieldset>
 <label>换机码<input name="pin" type="text" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="off" placeholder="原设备上的 6 位数字" required></label>
 <button class="primary">查看进度</button></form>
 <div id="pairPreview" hidden></div><small id="pairError" role="alert"></small>
 </details>`;
}
// Issuance and claiming never include the ID or code in a URL.
export function mountTransfer(dialog,cloud,id,onRestore){
 const find=sel=>dialog.querySelector(sel);
 const issue=find('#issuePin'),pair=find('#pair'),preview=find('#pairPreview'),error=find('#pairError');
 let selection=null;
 function reset(){
  selection=null;preview.hidden=true;preview.replaceChildren();pair.hidden=false;
  pair.elements.pin.value='';error.textContent='';
 }
 const close=()=>{
  reset();pair.reset();
  if(issue)issue.nextElementSibling.replaceChildren();
 };
 if(dialog.open&&dialog._clearPair)dialog.removeEventListener('close',dialog._clearPair);
 dialog._clearPair=close;
 dialog.addEventListener('close',close,{once:true});
 if(issue)issue.onclick=async()=>{
  const box=issue.nextElementSibling;
  issue.disabled=true;box.textContent='正在核对档案…';
  try{
   const result=await cloud.issue(id);
   if(!dialog.open||!issue.isConnected)return;
   box.innerHTML=`<div class="row">${avatar(result.avatar)}<b></b><strong>${result.pin}</strong></div>
    <small>10 分钟内有效，只能用一次。请在新设备点「换设备」，不要把码发给别人。</small>`;
   box.querySelector('b').textContent=result.name;
   issue.textContent='重新生成换机码';
   setTimeout(()=>{if(box.querySelector('strong')?.textContent===result.pin)box.textContent='换机码已过期。';},600000);
  }catch(e){box.textContent=e.message;}
  finally{issue.disabled=false;}
 };
 pair.onchange=e=>{if(e.target.name==='icon')find('#pairIcon').textContent=avatarNames[Number(e.target.value)];};
 pair.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();
  const button=pair.querySelector('button');
  if(button.disabled)return;
  button.disabled=true;error.textContent='正在查找…';
  const fields={name:pair.elements.name.value,avatar:Number(pair.elements.icon.value),pin:pair.elements.pin.value};
  try{
   const info=await cloud.preview(fields);
   if(!dialog.open||!pair.isConnected)return;
   error.textContent='';selection=fields;pair.hidden=true;preview.hidden=false;
   preview.innerHTML=`<div class="row">${avatar(info.avatar)}<b></b></div>
    <strong>已读 ${info.stories} 篇 · ${info.badges} 枚徽章</strong>
    <div class="row"><button class="primary" id="confirmPair">恢复这份进度</button><button class="link" id="editPair">重新填写</button></div>`;
   preview.querySelector('b').textContent=info.name;
   find('#editPair').onclick=reset;
   find('#confirmPair').onclick=async event=>{
    const confirm=event.currentTarget;
    if(!selection||confirm.disabled)return;
    confirm.disabled=true;find('#editPair').disabled=true;
    try{onRestore(await cloud.claim(selection));}
    catch(e){reset();error.textContent=e.message;}
   };
   preview.scrollIntoView({block:'nearest'});
  }catch(e){error.textContent=e.message;}
  finally{button.disabled=false;}
 };
}
