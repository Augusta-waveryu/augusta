// The profile and classroom share a storage service. Respect a server cooldown
// across both request paths, including when the child reloads the same tab.
const key='pet.sync.retryAfter';
const notice='云端暂时休息，先在这台设备继续学。请保留浏览器记录，稍后会自动同步。';
export function cooldown(){
 try{return Math.max(0,Number(sessionStorage.getItem(key)||0)-Date.now());}catch{return 0;}
}
export function checkCloud(response){
 const wait=Number(response?.headers.get('retry-after'));
 if(response?.status===503&&wait>0){
  try{sessionStorage.setItem(key,String(Date.now()+Math.min(1800,wait)*1000));}catch{}
 }
 const ms=cooldown();
 if(ms){
  const label=document.getElementById('syncNotice');
  if(label){label.textContent=notice;label.hidden=false;}
  throw Object.assign(new Error(notice),{status:503,retryAfter:ms});
 }
 if(response?.ok){
  const label=document.getElementById('syncNotice');
  if(label)label.hidden=true;
 }
}
