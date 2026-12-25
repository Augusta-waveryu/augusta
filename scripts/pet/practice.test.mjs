import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../../public/pet/lessons.json' with {type:'json'};
import rows from '../../public/pet/words.json' with {type:'json'};
import {feedback,spelling,skip,remaining,solved} from '../../public/pet/practice.js';
import {prepare,fresh,openDay,correct} from '../../public/pet/core.js';
import {course} from '../../public/pet/month.js';
import {ipa,seconds,examples} from '../../public/pet/reference.js';
import {rotation} from '../../public/pet/listening.js';
import {validateProfile} from '../../lib/pet-profile.js';
import {unlocked,streak,dashboard} from '../../public/pet/trail.js';
const words=prepare(rows,catalog);
const {rounds,themes}=course(catalog,words);
test('Every current target has a complete example, reversible blank, part of speech and IPA',()=>{
 for(const w of words.values()){
  assert.ok(ipa[w.id]);
  const sample=[...words.values()].find(t=>t.en===w.en&&t.example)?.example||examples[w.en];
  assert.match(sample,/^[A-Z].*[?.!]$/,w.en);
 }
 assert.match(words.get('r1-8').zh,/把某人的名字加到/);
 assert.equal(catalog.length,seconds.length);
 for(const [i,l] of catalog.entries()){
  assert.ok(seconds[i]>1);
  for(const id of l.ids){
   const w=words.get(id);
   assert.match(w.zh,/^[a-z]+\./);
   assert.match(w.example,/^[A-Z].*[?.!]$/);
   assert.ok(correct(w.blank.replace('_____',w.en),w.example));
   assert.ok(!w.example.includes('look for from'));
  }
 }
 for(const list of rounds)for(const [id,gap] of list){
  assert.match(gap.replace('_____',words.get(id).en),/^[A-Z].*[?.!]$/);
  assert.equal(gap.split('_____').length,2);
 }
});
test('Specific writing feedback and edit alignment preserve original text',()=>{
 assert.match(feedback('I would look for from the desk At the aquarium,'),/under the desk\./);
 assert.match(feedback('We had fun'),/句末/);
 assert.equal(spelling('aqarim','aquarium').map(r=>r[0]).join(''),'aq·ari·m');
});
test('Out-of-order old completion unlocks just its own week, streak counts distinct dates',()=>{
 const s=fresh();s.next=3;s.writes=[{date:1,idx:8},{date:1,idx:9},{date:2,idx:10}];
 openDay(s,catalog,3);
 assert.equal(streak(s,3),2);
 assert.equal(unlocked(s,1),true);assert.equal(unlocked(s,0),false);
 const html=dashboard(s,catalog,3,true,themes);
 assert.equal((html.match(/data-state="未开始" disabled/g)||[]).length,9);
 assert.match(html,/第 4 周挑战 <svg class="lock"/);
});
test('Skip and reload keep first-attempt penalty, archive schema protects order and replay',()=>{
 const s=fresh();openDay(s,catalog,10);
 const r={pos:0,right:0,miss:true};
 skip(r);s.rounds={0:r};validateProfile({name:'Foo',state:s});
 assert.deepEqual(remaining(structuredClone(r)),[1,2,3,4,0]);
 for(let i=0;i<5;i++)solved(r);
 assert.equal(r.right,4);r.done=true;validateProfile({name:'Foo',state:s});
 r.pos=3;r.order=[1,1];assert.throws(()=>validateProfile({name:'Foo',state:s}));
});
test('Manual playlist navigation remains in the learned pool at round boundaries',()=>{
 const d=rotation([2,8,5],[],Math.random,true);
 d.seek(2);assert.equal(d.current,5);
 d.move(1);assert.equal(d.current,2);
 d.seek(4);assert.equal(d.position,0);
 assert.deepEqual(d.playlist,[2,8,5]);
});
import {challengeScore} from '../../public/pet/challenge-score.js';
import {points} from '../../lib/pet-room.js';
test('Round summary and room points match all historical first-attempt counts',()=>{
 for(let right=0;right<=5;right++){
  assert.equal(challengeScore(right),2*right);
  assert.equal(points({type:'week',n:1,badges:0,right}).points,challengeScore(right));
 }
});
