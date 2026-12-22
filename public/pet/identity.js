// Shared by the join form and the room service. Existing local nicknames may
// contain spaces, punctuation or emoji. Never render them as HTML.
export const cleanName=text=>text.normalize('NFKC').trim().replace(/\s+/gu,' ');
export const validName=name=>typeof name==='string'&&name.length>0&&[...name].length<=12&&!/[\p{C}<>]/u.test(name);
export const roomNameAllowed=name=>validName(name)&&cleanName(name)===name&&!/@|\d{7}/u.test(name);
export function showInstallHint(nav){
 const ua=nav.userAgent;
 const ipad=/iPad/.test(ua)||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1);
 return ipad&&!nav.standalone&&/Version\/[\d.]+.*Safari\//.test(ua)&&
   !/CriOS|FxiOS|EdgiOS|OPiOS|MicroMessenger|Chrome\//i.test(ua);
}
