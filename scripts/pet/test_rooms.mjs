// Run only from a private terminal with a storage adapter. Never expose this as an HTTP action.
import {open,realpath,stat} from 'node:fs/promises';
import {dirname,isAbsolute,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {provisionRoom} from '../../lib/pet-room.js';

export async function prepareRooms(store,file){
 const dir=await realpath(dirname(file));
 const site=fileURLToPath(new URL('../../',import.meta.url));
 if(!isAbsolute(file)||!relative(site,dir).startsWith('../')||((await stat(dir)).mode&0o077))
  throw Error('Use a new path in a private directory outside the site.');
 const handle=await open(file,'wx',0o600);
 try{
  const rooms=[await provisionRoom(store),await provisionRoom(store)];
  await handle.writeFile(JSON.stringify(rooms));
 }finally{await handle.close();}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 if(process.argv[2]!=='--prepare-live-tests')throw Error('Specify --prepare-live-tests and a private output path');
 const {store}=await import('../../lib/pet-blob.js');
 await prepareRooms(store,process.argv[3]);
 console.log('Prepared two isolated rooms for the browser test.');
}
