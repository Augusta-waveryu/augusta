"""Two isolated devices. Only run with newly provisioned, disposable test rooms."""
import json,os,sys,secrets
from playwright.sync_api import sync_playwright
from learn_audio import silent

base=sys.argv[1].rstrip('/')
prefix='live-' if base.startswith('https') else ''
with open(os.environ['PET_TEST_ROOMS']) as f: rooms=json.load(f)
with sync_playwright() as pw:
 browsers=[pw.webkit.launch(),pw.chromium.launch(channel='chrome')]
 admin=pw.request.new_context()
 def api(body):
  r=admin.post(base+'/api/pet',data=body)
  assert r.ok,r.status
  return r.json()
 for room in rooms:assert not api(dict(op='manage',**room))['members']
 code=rooms[0]['code']
 errors=[]
 def device(i):
  w,h=[(820,1180),(1180,820)][i]
  p=browsers[i].new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,timezone_id='Asia/Taipei')
  silent(p)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(40000)
  p.goto(base+'/pet/');p.wait_for_selector('#say')
  return p
 def synced(p):
  p.wait_for_function("""()=>document.getElementById('cloudState').textContent==='已同步'
   && !JSON.parse(localStorage.getItem('pet.morning.v1')).race?.pending.length""")
 def pull(p):
  p.tap('#reader');p.tap('[data-sync]')
  synced(p)
  if p.is_visible('#readers'):p.tap('[data-back]')
 def restore(p,credential):
  p.tap('#reader');p.tap('#recover summary')
  p.fill('#learnCode',credential);p.tap('#restore button')
  p.wait_for_selector('#readers',state='hidden')
  synced(p)
 def state(p):
  return p.evaluate("""()=>{
   const s=JSON.parse(localStorage.getItem('pet.morning.v1'));
   return [s.next,s.avatar,Object.keys(s.badges).length,s.writes.map(w=>w.text),Object.keys(s.items).length,
    s.mistakes['r4-8'].count,s.session.stage,Object.keys(s.history||{}).length,
    Object.values(s.history||{}).filter(e=>e[2]==='sentence').map(e=>e[3]).sort()];
  }""")
 try:
  a,b=device(0),device(1)
  token=secrets.token_hex(32)
  api(dict(op='join',code=code,token=token,name='Cloud',avatar=19,stories=1,badges=1))
  a.evaluate("""async ([code,token])=>{
    const {prepare,day,fresh,openDay,advance,finish,save}=await import('./core.js');
    const {heard,collect}=await import('./journey.js');
    const ls=await (await fetch('lessons.json')).json();
    prepare(await (await fetch('words.json')).json(),ls);
    const s=fresh(),d=day(),a=openDay(s,ls,d-1);
    heard(s,0);a.ids.forEach(k=>heard(s,0,k));
    a.stage='quiz';while(a.stage==='quiz')advance(a);
    a.composed=true;a.draft='I went to the aquarium.';a.stage='rate';finish(s,d-1,ls);
    delete s.writes[0].idx;collect(s,ls,d-1);
    s.mistakes={'r4-8':{count:1,last:'aq',date:d-1,mode:'recall',passed:false}};
    s.race={code,token,name:'Cloud',pending:[]};
    const second=openDay(s,ls,d);second.stage='quiz';
    heard(s,1);second.ids.forEach(k=>heard(s,1,k));
    save(localStorage,s);
    localStorage.setItem('pet.readers.v1',JSON.stringify({active:'first',people:[{id:'first',name:'Cloud'}]}));
  }""",[code,token])
  a.reload();a.wait_for_selector('#answer');a.wait_for_selector('#swim .mine')
  pull(a);synced(a)
  assert state(a)[:7]==[1,19,1,['I went to the aquarium.'],6,1,'quiz'],state(a)
  a.tap('#reader');a.tap('#backup summary');a.wait_for_selector('[data-reveal]')
  a.screenshot(path=prefix+'cloud-account.png')
  assert not a.inner_text('#privateID')
  a.tap('[data-reveal]');credential=a.inner_text('#privateID')
  assert len(credential)==23 and credential not in a.url
  if prefix:
   # Keep just the locator for cleanup of this one synthetic test record.
   import hashlib
   with open('fixture-locator.txt','x') as log:
    log.write(hashlib.sha256(('pet-path-v1:'+credential.replace('-','')).encode()).hexdigest())
  a.tap('[data-back]');restore(b,credential)
  assert state(b)==state(a)
  b.wait_for_selector('#swim .mine')
  assert b.inner_text('#readerName')=='Cloud'
  assert b.text_content('[data-do=room]')=='我的房间'
  print('PASS legacy migration and ID recovery: nickname, avatar, room, badge, sentence, quiz, mistakes and review schedule')
  # Pause each device independently, then reconnect both to force a stale base.
  for p in (a,b):p.context.set_offline(True)
  for i,p in enumerate((a,b)):
   p.fill('#answer',['aquariom','aquariumm'][i]);p.tap('#answerForm button')
   p.tap('#answerForm button')
  for p in (a,b):p.context.set_offline(False)
  for p in (a,b):synced(p)
  for p in (a,b):pull(p)
  assert state(a)[5]==state(b)[5]==3,(state(a),state(b))
  assert state(a)[7]==state(b)[7]==2
  print('PASS simultaneous different wrong answers merged without losing the legacy mistake')
  bank=a.evaluate("async()=>Object.fromEntries((await (await fetch('words.json')).json()).map(r=>r.slice(0,2)))")
  for i,p in enumerate((a,b)):
   p.context.set_offline(True)
   p.evaluate("""([bank,i])=>{
    const s=JSON.parse(localStorage.getItem('pet.morning.v1'));
    for(const key of s.session.queue){
      const input=document.querySelector('#answer');input.value=bank[key];
      input.dispatchEvent(new Event('input',{bubbles:true}));
      document.querySelector('#answerForm button').click();
      document.querySelector('#answerForm button').click();
    }
    const draft=document.querySelector('#draft');
    draft.value=(i?'You':'I')+' can use '+bank[s.session.ids[0]]+' in a sentence.';
    draft.dispatchEvent(new Event('input',{bubbles:true}));
    document.querySelector('[data-do=typed]').click();
    const button=document.querySelector('[data-do=finish]');
    button.click();button.click();
   }""",[bank,i])
  # Simulate one transient server error, then let the built-in retry finish.
  failed=[]
  def interrupt(route):
   if not failed and route.request.post_data_json['op']=='submit':
    failed.append(True);route.fulfill(status=503,json={'error':'temporarily busy'})
   else:route.continue_()
  a.route('**/api/pet',interrupt)
  for p in (a,b):p.context.set_offline(False)
  for p in (a,b):synced(p)
  for p in (a,b):pull(p)
  assert failed
  for p in (a,b):
   result=state(p)
   assert result[:3]==[2,19,3] and result[4:8]==[12,3,'done',28] and len(result[8])==2,result
   assert p.locator('[data-do=extra]').count()==1
   p.wait_for_selector('#swim .mine[data-stories="2"]')
  members=api(dict(op='manage',**rooms[0]))['members']
  assert len(members)==1
  m=members[0]
  assert (m['stories'],m['days'],m['badges'],m['total'])==(2,1,3,30)
  assert 'token' not in m and 'history' not in m and 'writes' not in m
  b.reload();b.wait_for_selector('[data-do=extra]');synced(b)
  assert state(b)==state(a)
  print('PASS rapid double-submit, simultaneous same course, injected 503 retry, 28 history entries and both sentences, 1 room member / 2 stories / 1 scoring day / 30 points')
  assert not errors,errors
 finally:
  for room in rooms:api(dict(op='close',**room))
  for browser in browsers:browser.close()
  print('Disposable rooms closed')
