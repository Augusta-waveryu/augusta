import {createHash} from 'node:crypto';

// Only a private locator. Never include it in the room, a profile or API output.
const digest=token=>createHash('sha256').update(token).digest('hex');
const link=(code,auth)=>'link-'+code+'-'+auth;
export async function linkProfile(store,key,race){
 const auth=digest(race.token);
 const saved=await store.read(race.code);
 if(!saved||saved.room.closed||!saved.room.members.some(m=>m.auth===auth))return false;
 const id=link(race.code,auth);
 const old=await store.read(id);
 if(old?.room.key===key)return true;
 // Don't replace another live binding. Disconnected or stale links are harmless.
 if(old&&await linkedState(store,race.code,auth))return false;
 try{await store.write(id,{key},old?.version??null);}
 catch(e){if(!e.conflict)throw e;return (await store.read(id))?.room.key===key;}
 return true;
}
export async function linkedState(store,code,auth){
 const key=(await store.read(link(code,auth)))?.room.key;
 if(!/^profile-[a-f0-9]{64}$/.test(key))return null;
 const state=(await store.read(key))?.room.profile?.state;
 const race=state?.race;
 return race?.code===code&&digest(race.token)===auth?state:null;
}
