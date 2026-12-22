"""Run three isolated learners plus two organisers against the same deployed API."""
from playwright.sync_api import sync_playwright
from learn_audio import instrument,listen
import sys
url=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8775').rstrip('/')+'/pet/'
prefix='live-' if url.startswith('https') else ''
errors=[]
with sync_playwright() as pw:
 webkit=pw.webkit.launch()
 chrome=pw.chromium.launch(channel='chrome')
 def device(browser):
  w,h=(820,1180) if browser==webkit else (1180,820)
  p=browser.new_context(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,timezone_id='Asia/Taipei').new_page()
  p.set_default_timeout(24000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('response',lambda r:errors.append((r.url,r.status)) if r.status>=400 else None)
  instrument(p)
  p.goto(url)
  p.wait_for_selector('#say')
  return p
 def op(p,k):p.tap('[data-race="'+k+'"]')
 def act(p,k):p.locator('[data-do="'+k+'"]').first.tap()
 def sync(p):p.locator('#contest [role=status]').filter(has_text='已同步').wait_for()
 links={}
 def open_admin(p):
  p.goto(links[p],wait_until='domcontentloaded')
  sync(p)
  assert '#' not in p.url and '?' not in p.url
  assert '家长组织台' in p.inner_text('#contest')
  assert '累计总榜' in p.inner_text('#contest') and '长期学习' in p.inner_text('#ranks')
  assert p.evaluate("!JSON.stringify(localStorage).includes('adminKey')&&!sessionStorage.length")
 def create(p):
  assert '组织台' not in p.inner_text('body')
  act(p,'room');op(p,'create')
  p.wait_for_selector('#privateLink')
  code=p.inner_text('.roomCode strong')
  links[p]=p.inner_text('#privateLink')
  assert '#room='+code+'&key=' in links[p]
  assert '私下保存、不要转发' in p.inner_text('#contest')
  op(p,'back')
  p.wait_for_selector('#privateLink',state='detached')
  assert not p.evaluate("JSON.parse(localStorage.getItem('pet.morning.v1')).race")
  act(p,'room')
  assert not p.locator('#privateLink').count()
  op(p,'back')
  p.goto(url+'manage.html#room='+code)
  p.wait_for_selector('text=请使用家长保存的完整管理链接。')
  assert not p.locator('.roomCode').count()
  open_admin(p)
  p.reload()
  p.wait_for_selector('text=请使用家长保存的完整管理链接。')
  open_admin(p)
  return code
 def close(p):
  open_admin(p)
  op(p,'leave');op(p,'confirm');p.wait_for_selector('text=比赛已结束，房间已清空。')
 def submit_round(p,wrong):
  act(p,'challenge')
  for idx,answer in enumerate(['aquarium','give up','captain','by hand','treasure hunt']):
   if idx<wrong:
    p.fill('#roundForm input','test')
    p.tap('#roundForm button')
    assert '再想' in p.inner_text('#round [role=status]')
   p.fill('#roundForm input',answer)
   p.tap('#roundForm button')
  p.wait_for_selector('[data-round=again]')
  p.tap('[data-round=close]')
  p.wait_for_function("!JSON.parse(localStorage.getItem('pet.morning.v1')).race.pending.length")
 host=device(webkit);host2=device(chrome)
 code=create(host)
 try:
  other=create(host2)
  assert code!=other
  print('Organisers created two independent rooms')
  players=[]
  for i,name in enumerate(['Pine','Mint','Oak']):
   p=device([webkit,chrome,webkit][i])
   players.append(p)
   act(p,'room')
   p.fill('[name=code]',code)
   p.fill('[name=name]',name)
   p.locator('[name=icon]').nth(i).tap()
   p.tap('#joinRoom button')
   sync(p)
   op(p,'back')
  print('Joined 3 separate contexts')
  p=players[0]
  listen(p);act(p,'read')
  for text in ['aquarium','look for','curious','octopus','find out','mystery']:
   p.fill('#answer',text);p.tap('#answerForm button');p.tap('#answerForm button')
  p.fill('#draft','I saw a fish at the aquarium.')
  act(p,'typed');act(p,'finish')
  p.wait_for_function("!JSON.parse(localStorage.getItem('pet.morning.v1')).race.pending.length")
  submit_round(players[1],0);submit_round(players[2],2)
  expected={'Pine':25,'Mint':10,'Oak':6}
  print('Completed daily tasks and two different weekly results')
  open_admin(host);open_admin(host2)
  assert host.locator('#ranks .swimmer').count()==3
  assert host.locator('#ranks .swimmer').filter(has_text='Pine').get_attribute('data-stories')=='1'
  for period in ['today','week','total']:
   op(host,period)
   for name,n in expected.items():
    assert host.locator('#ranks li').filter(has_text=name).locator('strong').inner_text()==f'{n} 分'
  # Mask the invitation code in screenshots. No credentials or codes in logs.
  host.screenshot(path=prefix+'organiser.png',mask=[host.locator('.roomCode strong')])
  assert 'Pine' not in host2.inner_text('#ranks')
  replay=players[1]
  replay.reload();act(replay,'room');sync(replay)
  assert replay.locator('#ranks li').count()==3
  assert '累计总榜' in replay.inner_text('#contest') and '长期学习' in replay.inner_text('#ranks')
  op(replay,'back')
  assert replay.locator('#swim .swimmer').count()==3
  assert replay.evaluate("document.querySelector('#swim').getBoundingClientRect().top>document.querySelector('#work').getBoundingClientRect().bottom")
  assert replay.locator('#swim .mine').inner_text().startswith('Mint')
  assert replay.locator('#swim .swimmer').filter(has_text='Pine').get_attribute('data-stories')=='1'
  replay.locator('#swim').scroll_into_view_if_needed()
  replay.screenshot(path=prefix+'swimmers.png')
  assert replay.evaluate("""async other=>{
    const r=JSON.parse(localStorage.getItem('pet.morning.v1')).race;
    const submit=async code=>fetch('/api/pet',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({op:'submit',token:r.token,code,event:{type:'week',n:1,right:5,date:Math.floor((Date.now()+28800000)/86400000),badges:0}})});
    const b=await (await submit(r.code)).json();
    const same=b.members.find(x=>x.name==='Mint').total===10;
    return same&&(await submit(other)).status===403;
   }""",other)
  assert replay.evaluate("""async ()=>{
    const r=JSON.parse(localStorage.getItem('pet.morning.v1')).race;
    for(const op of ['manage','close']){
     const reply=await fetch('/api/pet',{method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({op,token:r.token,code:r.code,adminKey:r.token,host:true})});
     if(reply.status!==403||Object.keys(await reply.json()).join()!=='error')return false;
    }
    return true;
  }""")
  assert not replay.locator('[data-race=confirm]').count()
  replay.goto(url+'manage.html#room='+code+'&key='+'0'*64)
  replay.wait_for_selector('text=请使用家长保存的完整管理链接。')
  assert '家长组织台' not in replay.inner_text('body') and not replay.locator('#ranks').count()
  assert len(errors)==4 and all(err[1]==403 for err in errors),errors
  print('PASS: one-time private link, locked on reload, missing/invalid key, no management using learner identity')
  op(host,'exit')
  host.wait_for_selector('text=已退出管理。')
  assert not host.locator('#ranks').count()
  print('PASS: today/week/all-time, reload, idempotent replay, foreign room token rejected')
 finally:
  if 'other' in locals():close(host2)
  close(host)
  print('Test rooms closed')
  chrome.close();webkit.close()
