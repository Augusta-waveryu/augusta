// The reader only clones JSON profile objects and replaces literal HTML characters.
if(!Object.hasOwn)Object.hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
if(!Object.fromEntries)Object.fromEntries=entries=>{
  const out={};
  for(const [key,value] of entries)Object.defineProperty(out,key,{value,enumerable:true,writable:true,configurable:true});
  return out;
};
if(!window.structuredClone)window.structuredClone=value=>JSON.parse(JSON.stringify(value));
if(!crypto.randomUUID)crypto.randomUUID=()=>{
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  return Array.from(bytes,(n,i)=>([4,6,8,10].includes(i)?'-':'')+n.toString(16).padStart(2,'0')).join('');
};
if(!Element.prototype.replaceChildren)Element.prototype.replaceChildren=function(...items){
  this.textContent='';this.append(...items);
};
for(const dialog of document.querySelectorAll('dialog')){
  if(typeof dialog.showModal==='function'&&typeof dialog.close==='function')continue;
  dialog.classList.add('legacyDialog');
  dialog.setAttribute('role','dialog');
  dialog.setAttribute('aria-modal','true');
  Object.defineProperty(dialog,'open',{get(){return this.hasAttribute('open');}});
  dialog.showModal=function(){
    this.setAttribute('open','');
    this.tabIndex=-1;
    this.focus();
  };
  dialog.close=function(){
    if(!this.open)return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
}
