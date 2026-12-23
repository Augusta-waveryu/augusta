import {get,head,put,BlobPreconditionFailedError} from '@vercel/blob';
const path=id=>id.startsWith('lookup-')?'pet/lookup/v1/'+id.slice(7)+'.json':
 id.startsWith('budget-')?'pet/budget/v1/'+id.slice(7)+'.json':
 id.startsWith('handoff-')?'pet/transfers/v1/'+id.slice(8)+'.json':
 id.startsWith('link-')?'pet/links/v1/'+id.slice(5)+'.json':
 id.startsWith('profile-')?'pet/profiles/v1/'+id.slice(8)+'.json':'pet/rooms/v1/'+id+'.json';
// Compressed GET responses may carry W/"…" instead of the storage ETag.
// A fresh HEAD alone could refer to newer bytes. Never pair it with an older body.
export async function readVersion(key,fetchBlob=get,metadata=head){
 for(let attempt=0;attempt<3;attempt++){
  const result=await fetchBlob(key,{access:'private',useCache:false,headers:{'Accept-Encoding':'identity'}});
  if(!result)return null;
  const room=await new Response(result.stream).json();
  const tag=result.blob.etag;
  if(!tag)break;
  if(!tag.startsWith('W/'))return {version:tag,room};
  const {etag}=await metadata(key);
  if(etag&&tag==='W/'+etag)return {version:etag,room};
 }
 throw Object.assign(Error('请稍等，正在重新读取进度。'),{status:503});
}
export const store={
 read(id){return readVersion(path(id));},
 async write(id,room,version){
  if(version!==null&&(!version||version.startsWith('W/')))throw Error('Missing strong version');
  try{
   await put(path(id),JSON.stringify(room),{access:'private',contentType:'application/json',
    addRandomSuffix:false,...(id.startsWith('handoff-')||id.startsWith('budget-')?{ttlDays:1}:{}),allowOverwrite:!!version,...(version?{ifMatch:version}:{})});
  }catch(e){
   if(e instanceof BlobPreconditionFailedError||[409,412].includes(e.status)||(!version&&/already exists/i.test(e.message)))e.conflict=true;
   throw e;
  }
 }
};
