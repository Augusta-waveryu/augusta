"""Synthetic iPad → desktop. Requires a new disposable room and no existing browser data."""
import os,sys,json,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
from learn_audio import silent
base=sys.argv[1].rstrip('/')
live=base.startswith('https://')
room=json.loads(Path(os.environ['PET_TEST_ROOMS']).read_text())[0]
name=room['name']
code=room['code']
with sync_playwright() as pw:
 api=pw.request.new_context()
 def call(data):
  res=api.post(base+'/api/pet',data=data)
  assert res.ok,res.status
  return res.json()
 members=call(dict(op='manage',code=code,adminKey=room['adminKey']))['members']
 assert len(members)==1 and members[0]['name']==name and members[0]['total']==0 and name.startswith('QA')
 tablet=pw.webkit.launch()
 desktop=pw.chromium.launch(channel='chrome',args=['--mute-audio'])
 errors=[]
 def device(b):
  tab=b.new_page(viewport={'width':820,'height':1180} if b==tablet else {'width':1280,'height':840},is_mobile=b==tablet,has_touch=True,timezone_id='Asia/Shanghai')
  tab.on('pageerror',lambda e:errors.append(e.name))
  silent(tab)
  tab.set_default_timeout(40000 if live else 8000)
  tab.goto(base+'/pet/');tab.wait_for_selector('#say')
  return tab
 def current(tab):
  return tab.evaluate("""()=>{
    const g=JSON.parse(localStorage['pet.readers.v1']||'null')||{active:'first'}
    return JSON.parse(localStorage['pet.morning.v1'+(g.active==='first'?'':'.'+g.active)])
  }""")
 def synced(tab):tab.wait_for_function("document.getElementById('cloudState').textContent==='已同步'")
 a=device(tablet)
 token=room['token']
 day=a.evaluate('Math.floor((Date.now()+28800000)/86400000)')

 for n in [1,2]:
  result=call(dict(op='submit',code=code,token=token,event=dict(type='day',n=n,date=day-2+n,right=5 if n==1 else 3,wrote=True,review=n==2,badges=1 if n==1 else 3,stories=n)))
 assert result['members'][0]['total']==48
 a.evaluate("""async ([code,token,name])=>{
  const {day,openDay,prepare,fresh,finish,save}=await import('./core.js')
  const {heard,collect}=await import('./journey.js')
  const l=await (await fetch('lessons.json')).json()
  prepare(await (await fetch('words.json')).json(),l)
  const s=fresh(),d=day()
  for(const k of [d-1,d]){
   const sess=openDay(s,l,k)
   heard(s,sess.idx);sess.ids.forEach(id=>heard(s,sess.idx,id))
   sess.stage='rate';sess.pos=sess.queue.length;sess.composed=true;sess.draft='Test sentence'
   if(!finish(s,k,l)) throw Error('bad fixture')
   collect(s,l,k)
  }
  s.history={}
  for(let i=0;i<17;i++)s.history[crypto.randomUUID()]=[d,s.session.ids[i%6],i<6?'recall':i<16?'gap':'sentence','Test',i>3]
  s.mistakes=Object.fromEntries(s.session.ids.slice(0,3).map(k=>[k,{date:d,count:1,last:'Test',mode:'gap',passed:false}]))
  s.avatar=8;s.race={code,token,name,pending:[]}
  save(localStorage,s)
  localStorage.setItem('pet.readers.v1',JSON.stringify({active:'first',people:[{id:'first',name}]}))
 }""",[code,token,name])
 a.reload();synced(a);a.wait_for_selector('#swim .mine')
 expected=current(a)
 assert len(expected['history'])==17 and expected['next']==2 and len(expected['badges'])==3
 locator=a.evaluate("JSON.parse(localStorage['pet.sync.v1.first']).token")
 if live:
  Path('fixture-locator.txt').write_text(hashlib.sha256(('pet-path-v1:'+locator).encode()).hexdigest())
 def search(tab,icon=8):
  tab.click('#reader');tab.click('#transfer summary')
  tab.fill('#pair [name=name]',name)
  tab.locator('#pair [name=icon]').nth(icon).check()
  tab.click('#pair button')
 def check_current(tab):
  tab.wait_for_selector('#readers',state='hidden');synced(tab)
  tab.wait_for_selector('#swim .mine')
  actual=current(tab)
  assert actual['race']['token']!=expected['race']['token']
  actual['race']['token']=expected['race']['token']
  assert actual==expected
  tab.click('#reader')
  assert tab.locator('[data-reveal]').count()==0 and tab.locator('#issuePin').count()==0
  assert tab.locator('.person').count()==1 and '已读 2 篇 · 3 枚徽章' in tab.inner_text('.person')
  tab.click('[data-back]');tab.click('#motivation summary');tab.click('[data-do=room]');tab.wait_for_selector('#ranks li')
  assert '48 分' in tab.inner_text('#ranks li')
  tab.click('[data-race=back]')
 b=device(desktop)
 if not live:
  b.click('#reader');b.fill('#nickname',name);b.click('#signup button');synced(b)
  assert current(b)['next']==0
  # A removed empty profile on the desktop cannot overwrite the real profile.
  def deny(route):
   req=route.request.post_data_json
   if req['op']=='profileRead' and req['token']!=locator and not req['token'].startswith('D1.'):route.fulfill(status=403,json={})
   else:route.continue_()
  b.route('**/api/pet',deny)
 search(b,7)
 b.wait_for_function("document.getElementById('pairError').textContent.includes('请检查小名和头像')")
 assert current(b)['next']==0 and b.locator('#pairPreview .person').count()==0
 print('PASS wrong avatar rejected')
 b.locator('#pair [name=icon]').nth(8).check();b.click('#pair button')
 check_current(b)
 b.reload();check_current(b)
 print('PASS nickname + avatar only; single match auto-recovery and refresh 2 stories / 3 badges / 48 points, all study fields identical')
 aux=a.evaluate("async()=>(await import('./cloud.js')).newID()")
 if live:Path('fixture-aux.txt').write_text(hashlib.sha256(('pet-path-v1:'+aux).encode()).hexdigest())
 call(dict(op='profileSave',token=aux,revision=0,profile=dict(name=name,state=dict(next=0,session=None,writes=[],items={},avatar=8))))
 c=device(desktop)
 search(c)
 c.wait_for_selector('#editPair')
 assert c.locator('#pairPreview .person').count()==2
 assert '2 篇 · 3 枚徽章' in c.locator('#pairPreview .person').first.inner_text()
 assert '0 篇 · 0 枚徽章' in c.locator('#pairPreview .person').last.inner_text()
 c.click('#editPair');assert current(c)['next']==0
 c.click('#pair button');c.locator('#pairPreview .person').first.click();check_current(c)
 print('PASS same nickname + avatar, progress disambiguated, go back then choose, no duplicates')
 a.tap('#reader');a.tap('#guard')
 a.wait_for_selector('#guard[aria-pressed=true]')
 res=call(dict(op='nicknameFind',name=name,avatar=8))
 assert len(res['matches'])==1 and res['matches'][0]['stories']==0
 a.tap('#backup summary');a.tap('#issuePin');a.wait_for_selector('#issueResult strong')
 pin=a.inner_text('#issueResult strong');assert len(pin)==6
 b=device(desktop)
 b.click('#reader');b.click('#transfer summary')
 b.fill('#pair [name=name]',name)
 b.locator('#pair [name=icon]').nth(8).check()
 b.click('#pinMode summary')
 b.fill('#pair [name=pin]',pin);b.click('#pair button')
 b.wait_for_selector('#confirmPair')
 assert '已读 2 篇 · 3 枚徽章' in b.inner_text('#pairPreview')
 b.click('#confirmPair');b.wait_for_selector('#readers',state='hidden');synced(b)
 b.wait_for_selector('#swim .mine');assert current(b)==expected
 b.reload();synced(b);b.wait_for_selector('#swim .mine');assert current(b)==expected
 b.click('#reader')
 assert b.locator('.person').count()==1 and '已读 2 篇 · 3 枚徽章' in b.inner_text('.person')
 b.click('[data-back]');b.click('#motivation summary');b.click('[data-do=room]');b.wait_for_selector('#ranks li')
 assert '48 分' in b.inner_text('#ranks li')
 assert not errors,errors
 print('PASS desktop preview, single restored account, complete state, 2 stories / 3 badges / 48 points, 17 events, 3 mistakes, refresh')
 res=api.post(base+'/api/pet',data=dict(op='transferClaim',pin=pin,name=name,avatar=8))
 assert res.status==403
 print('PASS code replay rejected')
 tablet.close();desktop.close()
