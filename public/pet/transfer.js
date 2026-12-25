import {avatarNames,avatar} from './avatars.js';
export function transferForm(){
 return `<details id="transfer"><summary>换设备 · 找回原来的进度</summary>
 <small>输入小名、选头像，就能继续学习。</small>
 <form id="pair">
 <label>我的小名<input name="name" maxlength="24" autocomplete="off" required></label>
 <fieldset><legend>我的头像　<span id="pairIcon"></span></legend>
 <div class="portraitGrid">${avatarNames.map((label,i)=>`<label><input type="radio" name="icon" aria-label="${label}" value="${i}" required><span>${avatar(i)}</span></label>`).join('')}</div>
 </fieldset>
 <details id="pinMode"><summary>已开启保护？用换机码</summary><label>换机码<input name="pin" type="text" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="off" placeholder="原设备上的 6 位数字"></label></details>
 <button class="primary">继续学习</button></form>
 <div id="pairPreview" hidden></div><small id="pairError" role="alert"></small>
 </details>`;
}
// Issuance and claiming never include the ID or code in a URL.
export function mountTransfer(dialog,cloud,id,onRestore){
 const find=sel=>dialog.querySelector(sel);
 const issue=find('#issuePin'),pair=find('#pair'),preview=find('#pairPreview'),error=find('#pairError');
 let selection=null;
 find('#pinMode').ontoggle=e=>{if(!e.target.open)pair.elements.pin.value='';};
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
 const guard=find('#guard');
 if(guard)guard.onclick=async()=>{
  guard.disabled=true;
  try{
   const enabled=await cloud.guard(id,guard.getAttribute('aria-pressed')!=='true');
   find('.safety').firstChild.textContent=enabled?'换机保护已开启。':'知道小名和头像就能进入档案。';
   guard.setAttribute('aria-pressed',String(enabled));guard.textContent=enabled?'关闭换机保护':'开启换机保护';
   find('#guardNotice').textContent=enabled?'已开启。换设备时请先生成换机码。':'已关闭。输入小名、选头像，就能继续学习。';
  }catch(e){find('#guardNotice').textContent=e.message;}
  finally{guard.disabled=false;}
 };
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
  const fields={name:pair.elements.name.value,avatar:Number(pair.elements.icon.value),pin:find('#pinMode').open?pair.elements.pin.value:''};
  if(find('#pinMode').open&&!fields.pin){error.textContent='请输入换机码，或收起备用方式。';button.disabled=false;return;}
  try{
   const info=await cloud.preview(fields);
   if(!dialog.open||!pair.isConnected)return;
   const entries=info.matches||[info];
   if(!fields.pin&&entries.length===1){
    error.textContent='正在恢复…';
    onRestore(await cloud.claim({...fields,choice:entries[0].choice}));
    return;
   }
   error.textContent='';selection=fields;pair.hidden=true;preview.hidden=false;
   preview.innerHTML='<strong>选你的学习进度</strong>';
   for(const item of entries){
    const confirm=document.createElement('button');
    confirm.type='button';confirm.className='person';
    if(entries.length===1)confirm.id='confirmPair';
    confirm.innerHTML=`${avatar(item.avatar)}<span><strong></strong><small>已读 ${item.stories} 篇 · ${item.badges} 枚徽章</small></span><span>恢复 →</span>`;
    confirm.querySelector('strong').textContent=item.name;
    confirm.onclick=async()=>{
     if(!selection||confirm.disabled)return;
     preview.querySelectorAll('button').forEach(b=>b.disabled=true);
     try{onRestore(await cloud.claim({...selection,choice:item.choice}));}
     catch(e){reset();error.textContent=e.message;}
    };
    preview.append(confirm);
   }
   const back=document.createElement('button');back.type='button';back.className='link';
   back.id='editPair';back.textContent='返回重选';back.onclick=reset;preview.append(back);
   preview.scrollIntoView({block:'nearest'});
  }catch(e){error.textContent=e.message;}
  finally{button.disabled=false;}
 };
}
