import {createHash,createHmac,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {cleanName,validName} from '../public/pet/identity.js';
import {avatarNames} from '../public/pet/avatars.js';
const hash=value=>createHash('sha256').update(value).digest('hex');
const tags=(s,value)=>createHmac('sha256',s).update(value).digest('hex');
function secret(){
 const value=process.env.PET_HANDOFF_KEY;
 if(!/^[a-f0-9]{64}$/.test(value||''))throw Object.assign(Error('暂时无法换机'),{status:503});
 return Buffer.from(tags(Buffer.from(value,'hex'),'pet-device-v1'),'hex');
}
function reject(){throw Object.assign(Error('请检查小名和头像，或使用备用方式。'),{status:403});}
export function address(name,avatar){
 if(typeof name!=='string'||!validName(cleanName(name))||!Number.isInteger(avatar)||!avatarNames[avatar])return null;
 return 'lookup-'+hash(JSON.stringify([cleanName(name).toLowerCase(),avatar]));
}
export const addressOf=p=>p&&address(p.name,p.state.avatar);
// Only store private pointers. Re-check current identity and protection on every lookup.
export async function indexName(store,key,profile){
 const path=addressOf(profile);
 if(!path)return;
 for(let i=0;i<6;i++){
  const old=await store.read(path);
  const keys=old?.room.keys||[];
  if(keys.includes(key))return;
  try{return await store.write(path,{keys:[...keys,key]},old?.version??null);}
  catch(e){if(!e.conflict||i===5)throw e;}
 }
}
export function reference(key){
 return hash('pet-local-ref-v1:'+key);
}
export const isDevice=token=>typeof token==='string'&&token.startsWith('D1.');
function makeDevice(key,record){
 const iv=randomBytes(12);
 const cipher=createCipheriv('aes-256-gcm',secret(),iv);
 const body=JSON.stringify([key,addressOf(record.profile),record.epoch||'']);
 return 'D1.'+Buffer.concat([iv,cipher.update(body),cipher.final(),cipher.getAuthTag()]).toString('base64url');
}
export function openDevice(token){
 if(!isDevice(token)||token.length>400)reject();
 try{
  const bytes=Buffer.from(token.slice(3),'base64url');
  const decipher=createDecipheriv('aes-256-gcm',secret(),bytes.subarray(0,12));
  decipher.setAuthTag(bytes.subarray(-16));
  const [key,path,epoch]=JSON.parse(Buffer.concat([decipher.update(bytes.subarray(12,-16)),decipher.final()]).toString());
  return {key,path,epoch};
 }catch{reject();}
}
export function verifyDevice(device,record){
 if(!record||record.guarded||!device.path||addressOf(record.profile)!==device.path||(record.epoch||'')!==device.epoch)reject();
}
export async function deviceMember(store,token,code){
 const device=openDevice(token.slice(2));
 const record=(await store.read(device.key))?.room;
 verifyDevice(device,record);
 if(record.profile.state.race?.code!==code)reject();
 return record.profile.state.race.token;
}
export async function lookup(store,input){
 const path=address(input.name,input.avatar);
 if(!path)reject();
 const keys=(await store.read(path))?.room.keys||[];
 const matches=[];
 for(let i=0;i<keys.length;i+=5){
  const records=await Promise.all(keys.slice(i,i+5).map(key=>store.read(key)));
  for(const [j,row] of records.entries()){
   const record=row?.room;
   if(!record||record.guarded||addressOf(record.profile)!==path)continue;
   const key=keys[i+j],s=record.profile.state;
   const choice=tags(secret(),JSON.stringify(['choice',key,path,record.epoch||'']));
   if(input.op==='nicknameClaim'){
    if(input.choice===choice)return {token:makeDevice(key,record)};
    continue;
   }
   matches.push({choice,name:record.profile.name,avatar:s.avatar,stories:s.next,badges:Object.keys(s.badges||{}).length});
  }
 }
 if(!matches.length||input.op!=='nicknameFind')reject();
 return {matches:matches.sort((a,b)=>b.stories-a.stories||b.badges-a.badges)};
}
// A server-side budget slows repeated guesses without storing clear client addresses.
export async function lookupBudget(store,ip,now=Date.now()){
 const window=Math.floor(now/300000);
 const key='budget-'+tags(secret(),JSON.stringify([window,ip]));
 for(let i=0;i<5;i++){
  const old=await store.read(key);
  const n=old?.room.n||0;
  if(n>=20)break;
  try{return await store.write(key,{n:n+1},old?.version??null);}
  catch(e){if(!e.conflict)throw e;}
 }
 throw Object.assign(Error('先休息一会儿，再试一次。'),{status:429});
}
