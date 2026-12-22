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
 def sync(p):p.wait_for_function("document.querySelector('#contest [role=status]')?.innerText.includes('已同步')")
 def create(p):
  act(p,'room');op(p,'create')
  p.wait_for_selector('.roomCode strong')
  sync(p)
  return p.inner_text('.roomCode strong')
 def close(p):
  if not p.locator('#contest').is_visible():act(p,'room');sync(p)
  op(p,'leave');op(p,'confirm');p.wait_for_selector('#joinRoom')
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
  host.reload();act(host,'room');sync(host)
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
  assert len(errors)==1 and errors[0][1]==403,errors
  print('PASS: today/week/month, reload, idempotent replay, foreign room token rejected')
 finally:
  if 'other' in locals():close(host2)
  close(host)
  print('Test rooms closed')
  chrome.close();webkit.close()
