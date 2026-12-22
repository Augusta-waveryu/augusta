// Offline, admin-only migration. Add private pointers for pre-existing members.
// Does not modify any room, profile or event.
import {list} from '@vercel/blob';
import {store} from '../../lib/pet-blob.js';
import {linkProfile} from '../../lib/pet-links.js';
const code=process.argv[2];
if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code))throw Error('Expected a room code');
const prefix='pet/profiles/v1/';
let cursor,count=0;
do{
 const page=await list({prefix,cursor,limit:100});
 for(const blob of page.blobs){
  const file=blob.pathname.slice(prefix.length);
  if(!/^[a-f0-9]{64}\.json$/.test(file))continue;
  const key='profile-'+file.slice(0,-5);
  const race=(await store.read(key))?.room.profile?.state?.race;
  if(race?.code===code&&await linkProfile(store,key,race))count++;
 }
 cursor=page.cursor;
}while(cursor);
console.log('Verified profile links:',count);
