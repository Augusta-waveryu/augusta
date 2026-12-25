from playwright.sync_api import sync_playwright
from datetime import datetime,timedelta,timezone
from learn_audio import instrument,listen
import sys,json
base=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8774').rstrip('/')
with sync_playwright() as pw:
 for name,w,h in [('webkit',820,1180),('chrome',1180,820)]:
  browser=pw.webkit.launch() if name=='webkit' else pw.chromium.launch(channel='chrome')
  page=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,timezone_id='Asia/Taipei')
  page.set_default_timeout(14000)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
  start=datetime(2026,12,22,1,tzinfo=timezone.utc)
  page.clock.set_fixed_time(start)
  instrument(page,'normal' not in sys.argv)
  def tap(css):page.locator(css).first.tap()
  def act(k):tap('[data-do='+k+']')
  def snap(title):
   assert page.evaluate('document.body.scrollWidth<=innerWidth')
   page.screenshot(path=('live-' if base.startswith('https') else '')+name+'-'+title+'.png')
  def state():return page.evaluate("JSON.parse(localStorage.getItem('pet.morning.v1'))")
  def goto(offset):
   page.clock.set_fixed_time(start+timedelta(days=offset))
   page.reload()
   page.wait_for_selector('.node',state='attached')
  page.goto(base+'/pet/')
  page.wait_for_selector('#collection',state='attached')
  assert not page.locator('#taskList').is_visible()
  assert page.locator('.readerDay progress').count()==1
  act('expand')
  print(name,'loaded',base,flush=True)
  assert page.locator('.node').count()==7
  assert '今天没有到期复习' in page.locator('.taskLabel').inner_text()
  assert page.locator('.steps .checked').count()==0
  snap('tasks')
  assert page.is_disabled('.node[data-id="6"]')
  act('expand')
  bank=page.evaluate("async()=>Object.fromEntries((await (await fetch('words.json')).json()).map(r=>r.slice(0,2)))")
  for i in range(7):
   if i:goto(i+1)
   if i==0:
    act('play');page.wait_for_function("window.track&&track.currentTime>0.12")
    act('play')
    assert not page.locator('.steps .checked').count()
    goto(1)
    assert state()['session']['idx']==0
   if i:
    assert page.locator('.node .due').count()>0
   listen(page)
   print(name,'day',i+1,'audio complete',flush=True)
   act('read')
   session=state()['session']
   # Touch all of day 1. Remaining days use the same input and submit handlers.
   if not i:
    for k in session['queue']:
     page.fill('#answer',bank[k]);tap('#answerForm button');tap('#answerForm button')
   else:
    page.evaluate("""([queue,bank])=>{
     for(const key of queue){
       const input=document.querySelector('#answer');
       input.value=bank[key];input.dispatchEvent(new Event('input',{bubbles:true}));
       document.querySelector('#answerForm button').click();
       if(!document.querySelector('#answer:disabled'))throw Error(key);
       document.querySelector('#answerForm button').click()
     }
    }""",[session['queue'],bank])
   page.fill('#draft','I can use the words '+bank[session['ids'][0]]+' in a sentence.')
   act('typed')
   assert page.locator('.node[aria-current=step] .steps .checked').count()==4
   act('finish')
   assert page.locator('#toast').inner_text()
   assert page.locator('.node[data-state="已完成"]').count()==i+1
   assert state()['next']==i+1
   if not i:snap('reward')
   earned=state()['badges']
   page.reload();page.wait_for_selector('.node',state='attached')
   assert not page.locator('#toast').inner_text() and state()['badges']==earned
   assert 'day'+str(i+1) in earned
   print(name,i+1,'awards',len(earned),flush=True)
  assert len(state()['badges'])==10
  count=page.evaluate("async()=> (await (await fetch('lessons.json')).json()).length")
  assert f'7 / {count}' in page.locator('.readerDay').text_content()
  tap('#motivation summary');act('badges');assert page.locator('.won').count()==10
  snap('wall');act('closeWall')
  old=state()
  for key in ['listening','badges']: del old[key]
  old['session'].pop('composed',None)
  page.evaluate("old=>localStorage.setItem('pet.morning.v1',JSON.stringify(old))",old)
  page.reload();page.wait_for_selector('.node',state='attached')
  assert state()['items']==old['items'] and state()['writes']==old['writes']
  assert len(state()['badges'])==10 and not page.locator('#toast').inner_text()
  goto(8);assert state()['session']['idx']==7
  assert not errors,errors
  print(name,'PASS migration, delayed lesson, 7 days, review, 10 awards, idempotency, continue to day 8')
  browser.close()
