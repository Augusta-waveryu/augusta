import {get,put,BlobPreconditionFailedError} from '@vercel/blob';
import {run} from '../lib/pet-room.js';
const path=id=>'pet/rooms/v1/'+id+'.json';
const store={
 async read(id){
  const result=await get(path(id),{access:'private',useCache:false});
  if(!result)return null;
  return {version:result.blob.etag,room:await new Response(result.stream).json()};
 },
 async write(id,room,version){
  try{
   await put(path(id),JSON.stringify(room),{access:'private',contentType:'application/json',
    addRandomSuffix:false,allowOverwrite:!!version,...(version?{ifMatch:version}:{})});
  }catch(e){
   if(e instanceof BlobPreconditionFailedError)e.conflict=true;
   throw e;
  }
 }
};
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 if(req.method!=='POST'||!/^application\/json\b/i.test(req.headers['content-type']||'')||
    req.headers['sec-fetch-site']==='cross-site'||Number(req.headers['content-length'])>2048)
  return res.status(400).json({error:'请从晨读页打开比赛'});
 try{return res.status(200).json(await run(store,req.body));}
 catch(e){
  if([400,403,404,409,503].includes(e.status))return res.status(e.status).json({error:e.message});
  console.error('PET storage unavailable',e.name);
  return res.status(503).json({error:'比赛暂时无法连接，请稍后刷新'});
 }
}
