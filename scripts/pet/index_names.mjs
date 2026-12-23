// Private one-room migration. Never modify the profiles, race receipts or room.
import {readFile} from 'node:fs/promises';
import {authorize} from '../../lib/pet-room.js';
import {store} from '../../lib/pet-blob.js';
import {indexName,addressOf} from '../../lib/pet-lookup.js';
import {linkedState} from '../../lib/pet-links.js';

export async function indexRoom(db,code,adminKey){
 const before=await db.read(code);
 if(!before||before.room.closed||!authorize(before.room,code,adminKey))throw Error('Private link required');
 let indexed=0,withoutAvatar=0,unlinked=0;
 const versions=new Map();
 for(const m of before.room.members){
  const s=await linkedState(db,code,m.auth);
  if(!s){unlinked++;continue;}
  const key=(await db.read('link-'+code+'-'+m.auth)).room.key;
  const {room,version}=await db.read(key);
  if(room.profile.state.race?.token!==s.race.token)throw Error('Room link changed');
  versions.set(key,version);
  if(!addressOf(room.profile)){withoutAvatar++;continue;}
  await indexName(db,key,room.profile);
  indexed++;
 }
 if(before.version!==(await db.read(code)).version)throw Error('Room changed during verification');
 for(const [key,v] of versions)if((await db.read(key)).version!==v)throw Error('Profile changed during verification');
 return {indexed,withoutAvatar,unlinked,roomAndProfileVersionsUnchanged:true};
}
if(process.argv[2]==='--index-class'){
 const [code,file]=process.argv.slice(3);
 const links=[...(await readFile(file,'utf8')).matchAll(/#room=([A-HJ-NP-Z2-9]{8})&key=([0-9a-f]{64})\b/g)];
 const key=links.find(m=>m[1]===code)?.[2];
 console.log('Verified',await indexRoom(store,code,key));
}
