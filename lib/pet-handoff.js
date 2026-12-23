// A short-lived transfer requires proof from the already signed-in device.
// Nickname and avatar are visible on the board and are never secrets.
import {createCipheriv,createDecipheriv,createHmac,randomBytes,randomInt} from 'node:crypto';
import {cleanName,validName} from '../public/pet/identity.js';
import {avatarNames} from '../public/pet/avatars.js';
import {profileRequest,profilePath} from './pet-profile.js';

function fail(message='请核对昵称、头像和换机码。过期后请在原设备重新生成。',status=403){
 throw Object.assign(Error(message),{status});
}
function identity(name,avatar){
 if(typeof name!=='string'||!validName(cleanName(name))||!Number.isInteger(avatar)||!avatarNames[avatar])fail();
 return JSON.stringify([cleanName(name).toLowerCase(),avatar]);
}
const who=p=>identity(p.name,p.state.avatar??0);
const read=(store,token)=>profileRequest(store,{op:'profileRead',token});
export async function handoff(store,input,now=Date.now()){
 const secret=process.env.PET_HANDOFF_KEY;
 if(!/^[a-f0-9]{64}$/.test(secret||''))fail('暂时无法换机，请使用备用学习 ID。',503);
 const key=Buffer.from(secret,'hex');
 const tag=(label,value)=>createHmac('sha256',key).update(label+'|'+value).digest('hex');
 const issue=input.op==='transferIssue';
 if(issue&&(typeof input.token!=='string'||!/^[A-HJ-NP-Z2-9]{20}$/.test(input.token)))fail();
 const source=issue?(await read(store,input.token)).profile:null;
 const address=issue?who(source):identity(input.name,input.avatar);
 const path='handoff-'+tag('address',address);
 const proof=code=>tag('code',address+':'+code);
 if(!issue&&!/^[0-9]{6}$/.test(typeof input.pin==='string'?input.pin:''))fail();
 for(let attempt=0;attempt<6;attempt++){
  const saved=await store.read(path);
  const tickets=(saved?.room.tickets||[]).filter(t=>t.until>now&&t.remaining>0);
  const write=next=>store.write(path,{tickets:next},saved?.version??null);
  try{
   if(issue){
    const owner=tag('owner',profilePath(input.token));
    const pin=String(randomInt(1000000)).padStart(6,'0');
    if(tickets.some(t=>t.proof===proof(pin)))continue;
    const keep=tickets.filter(t=>t.owner!==owner);
    if(keep.length>=20)fail('现在换机的人有点多，请稍后再试。',429);
    const until=now+600000;
    const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
    cipher.setAAD(Buffer.from(address));
    const sealed=Buffer.concat([iv,cipher.update(input.token,'utf8'),cipher.final(),cipher.getAuthTag()]).toString('base64');
    await write([...keep,{owner,proof:proof(pin),until,remaining:5,sealed}]);
    return {pin,until,name:source.name,avatar:source.state.avatar??0};
   }
   const hit=tickets.find(t=>t.proof===proof(input.pin));
   if(!hit){
    if(tickets.length)await write(tickets.map(t=>({...t,remaining:t.remaining-1})).filter(t=>t.remaining));
    fail();
   }
   const bytes=Buffer.from(hit.sealed,'base64');
   const decipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
   decipher.setAAD(Buffer.from(address));decipher.setAuthTag(bytes.subarray(-16));
   const token=Buffer.concat([decipher.update(bytes.subarray(12,-16)),decipher.final()]).toString('utf8');
   const {profile}=await read(store,token);
   if(who(profile)!==address)fail();
   if(input.op==='transferPreview'){
    const s=profile.state;
    return {name:profile.name,avatar:s.avatar??0,stories:s.next,badges:Object.keys(s.badges||{}).length};
   }
   if(input.op!=='transferClaim')fail();
   // An atomic single use. The existing profile and its room binding stay intact.
   await write(tickets.filter(t=>t!==hit));
   return {token};
  }catch(e){if(!e.conflict)throw e;}
 }
 fail('正在换机，请稍后再试。',503);
}
