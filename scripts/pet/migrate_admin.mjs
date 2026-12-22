// Run through vercel env run -e production, never expose this operation over HTTP.
// Pass only the room code and an absolute private file path outside the repository.
import {open,realpath,stat} from 'node:fs/promises';
import {dirname,isAbsolute,relative} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {fileURLToPath} from 'node:url';
import {issueAdminKey,upgradeRoom,authorize} from '../../lib/pet-room.js';
import {store} from '../../lib/pet-blob.js';

export async function migrate(db,id,key){
 const before=await db.read(id);
 if(!before?.version||before.room.closed)throw Error('not an active room');
 if(authorize(before.room,id,key))return before.room;
 const room=upgradeRoom(before.room,id,key);
 await db.write(id,room,before.version);
 const after=await db.read(id);
 if(!isDeepStrictEqual(after?.room,room))throw Error('read-back mismatch');
 return after.room;
}

async function main(){
 const [id,file]=process.argv.slice(2);
 if(!/^[A-HJ-NP-Z2-9]{8}$/.test(id)||!isAbsolute(file))throw Error('invalid arguments');
 const dir=await realpath(dirname(file));
 const repo=fileURLToPath(new URL('../../',import.meta.url));
 if(!relative(repo,dir).startsWith('../')||((await stat(dir)).mode&0o077))throw Error('private directory required');
 const saved=await store.read(id);
 if(!saved?.version||saved.room.closed||saved.room.adminDigest)throw Error('not a legacy room');
 const key=issueAdminKey();
 upgradeRoom(saved.room,id,key);
 const link='https://waveryu.com/pet/manage.html#room='+id+'&key='+key;
 const handle=await open(file,'wx',0o600);
 try{
  await handle.writeFile('# PET 晨读 · 仅供家长\n\n房间 '+id+' 的管理链接，请私下保存、不要转发。\n\n[打开私密管理页]('+link+')\n\n');
  await handle.sync();
 }finally{await handle.close();}
 const next=await migrate(store,id,key);
 console.log('Verified full room equality after migration. Members:',next.members.length,
  'score events:',next.members.reduce((n,m)=>n+Object.keys(m.events).length,0));
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 main().catch(()=>{console.error('Migration stopped. Check the private report and current version before retrying.');process.exitCode=1;});
}
