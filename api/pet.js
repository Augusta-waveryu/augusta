import {lookupBudget} from '../lib/pet-lookup.js';
import {store} from '../lib/pet-blob.js';
import {run} from '../lib/pet-room.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','private, no-store');
 const limit=req.body?.op==='profileSave'?524288:2048;
 if(req.method!=='POST'||!/^application\/json\b/i.test(req.headers['content-type']||'')||
    req.headers['sec-fetch-site']==='cross-site'||Number(req.headers['content-length'])>limit||Buffer.byteLength(JSON.stringify(req.body??{}))>limit)
  return res.status(400).json({error:'请从晨读页重试。'});
 try{
  if(['nicknameFind','nicknameClaim'].includes(req.body?.op)){
   await lookupBudget(store,req.headers['x-real-ip']||req.socket?.remoteAddress||'unknown');
  }
  return res.status(200).json(await run(store,req.body));}
 catch(e){
  if([400,403,404,409,429,503].includes(e.status))return res.status(e.status).json({error:e.message});
  if(/403 Forbidden|suspended|quota exceeded/i.test(e.message)){
   res.setHeader('Retry-After','1800');
   return res.status(503).json({error:'云端暂时无法同步，请保留本机记录。'});
  }
  console.error('PET storage unavailable',e.name);
  return res.status(503).json({error:'连接暂时不稳定，请稍后再试。'});
 }
}
