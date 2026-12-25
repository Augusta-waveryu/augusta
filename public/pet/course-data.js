// One public snapshot per release. Never cache /api, audio files or learner data.
// Start reading the cache while Safari is still receiving the end of the HTML.
const cacheName='pet.public.course.v1';
const version=document.currentScript?.dataset.course;

function valid(data){
  const [rows,stories,clips]=data;
  if(!Array.isArray(rows)||!rows.length||!Array.isArray(stories)||!stories.length||!clips)
    throw Error('Incomplete course');
  return data;
}
// Separate from localStorage so even a full course cache cannot displace
// a learner's pending work. One key replaces the previous release atomically.
function snapshot(text){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(cacheName,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('release');
    request.onerror=request.onblocked=()=>reject(Error('Course cache unavailable'));
    request.onsuccess=()=>{
      const db=request.result;
      try{
        const tx=db.transaction('release',text?'readwrite':'readonly');
        const store=tx.objectStore('release');
        const op=text?store.put({version,text},'current'):store.get('current');
        tx.oncomplete=()=>resolve(op.result);
        tx.onabort=()=>reject(tx.error);
      }catch(error){reject(error);}
      finally{db.close();}
    };
  });
}
async function cached(){
  const hit=await snapshot();
  if(hit?.version!==version)throw Error('Cold start');
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(hit.text));
  const hash=Array.from(new Uint8Array(bytes).slice(0,12),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==version)throw Error('Stale course');
  return valid(JSON.parse(hit.text));
}
async function packed(){
  const local=cached().catch(()=>null);
  const incoming=new Promise(resolve=>{
    if(document.readyState!=='loading')resolve();
    else document.addEventListener('DOMContentLoaded',resolve,{once:true});
  }).then(()=>{
    const text=document.getElementById('petCourse')?.textContent;
    const data=valid(JSON.parse(text));
    local.then(hit=>{if(!hit)snapshot(text).catch(()=>{});});
    return data;
  }).catch(async error=>{
    const hit=await local;
    if(!hit)throw error;
    return hit;
  });
  return Promise.race([incoming,local.then(hit=>hit||incoming)]);
}
// The unbundled development page uses the same source files directly.
async function json(path,ms){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),ms);
  try{
    const res=await fetch(path,{signal:controller.signal});
    if(!res.ok)throw Error(path);
    return await res.json();
  }finally{clearTimeout(timer);}
}
export async function courseData(){
  if(version)return packed();
  return valid(await Promise.all([json('words.json',9000),json('lessons.json',9000),json('audio/index.json',5000).catch(()=>({}))]));
}
