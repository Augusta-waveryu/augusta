// Browser tests only. Use the production request processor with isolated, temporary rooms.
import http from 'node:http';
import {randomBytes} from 'node:crypto';
process.env.PET_HANDOFF_KEY=randomBytes(32).toString('hex');
import {prepareRooms} from './test_rooms.mjs';
import {run} from '../../lib/pet-room.js';
const data=new Map();
const store={
 async read(id){return structuredClone(data.get(id));},
 async write(id,room,version){
  if((data.get(id)?.version??null)!==version)throw Object.assign(Error(),{conflict:true});
  data.set(id,{room:structuredClone(room),version:(version??0)+1});
 }
};
if(process.env.PET_TEST_ROOMS)await prepareRooms(store,process.env.PET_TEST_ROOMS);
if(process.env.PET_SYNC_ROOMS)await prepareRooms(store,process.env.PET_SYNC_ROOMS);
http.createServer(async(req,res)=>{
 if(req.url!=='/api/pet'){
  const upstream=http.request({hostname:'127.0.0.1',port:8774,path:req.url,headers:req.headers},r=>{
   res.writeHead(r.statusCode,r.headers);r.pipe(res);
  });
  req.pipe(upstream);return;
 }
 let body='';
 for await(const part of req)body+=part;
 res.setHeader('Content-Type','application/json');
 try{res.end(JSON.stringify(await run(store,JSON.parse(body))));}
 catch(err){res.statusCode=err.status||500;res.end(JSON.stringify({error:err.message}));}
}).listen(8775,'127.0.0.1',()=>console.log('PET tests on 8775'));
