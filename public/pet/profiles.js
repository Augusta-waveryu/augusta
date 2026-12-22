// The first reader keeps the original storage key. Renaming never moves a record.
import {key} from './core.js';
export const rosterKey='pet.readers.v1';
export const first='first';
export const progressKey=id=>id===first?key:key+'.'+id;
export function roster(storage){
  const saved=JSON.parse(storage.getItem(rosterKey)||'null');
  if(!saved)return {active:first,people:[{id:first,name:''}]};
  if(!Array.isArray(saved.people)||!saved.people.some(p=>p.id===saved.active))throw Error('账号列表无法读取');
  return saved;
}
export function changeReader(storage,operation,id,text=''){
  const group=roster(storage);
  const person=group.people.find(p=>p.id===id);
  if(!person)throw Error('找不到这个账号，请刷新后再试。');
  if(operation==='switch')group.active=id;
  else{
    const name=text.normalize('NFKC').trim().replace(/\s+/gu,' ');
    if(!name||[...name].length>12||/[\p{C}<>]/u.test(name))throw Error('请用 1 到 12 个字给自己取个昵称。');
    if(group.people.some(p=>(operation==='create'||p.id!==id)&&p.name.toLowerCase()===name.toLowerCase()))
      throw Error('这个昵称已经有了。换一个，或点上面的名字进入。');
    if(operation==='create'){
      group.active=crypto.randomUUID();
      group.people.push({id:group.active,name});
    }else if(operation==='rename'){
      person.name=name;
      group.active=id;
    }else throw Error('操作无法完成。');
  }
  storage.setItem(rosterKey,JSON.stringify(group));
  return group;
}
export function mistake(state,id,answer,date,mode){
  const book=state.mistakes??={};
  const was=book[id];
  book[id]={count:(was?.count||0)+1,last:answer.trim(),date,mode,passed:false};
}
export function listMistakes(state){
  return Object.entries(state.mistakes||{}).sort(([,a],[,b])=>
    Number(a.passed)-Number(b.passed)||b.date-a.date||b.count-a.count);
}
