from learn_audio import instrument,listen
from playwright.sync_api import sync_playwright
import json,sys,datetime,pathlib
base=sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:8774'
public=base.startswith('https')
print('Testing',base)
with sync_playwright() as pw:
 for name,w,h in [('webkit',820,1180),('chrome',1180,820)]:
  browser=pw.webkit.launch() if name=='webkit' else pw.chromium.launch(channel='chrome')
  page=browser.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True,timezone_id='Asia/Taipei')
  instrument(page)
  page.set_default_timeout(13000)
  page.clock.set_fixed_time(datetime.datetime(2026,12,22,1,tzinfo=datetime.timezone.utc))
  errors=[]
  page.on('pageerror',lambda error: errors.append(str(error)))
  page.on('response',lambda r:errors.append((r.url,r.status)) if r.status>=400 else None)
  page.on('console',lambda m: errors.append(m.text) if m.type=='error' else None)
  def tap(selector):page.locator(selector).first.tap()
  def act(name):tap('[data-do='+name+']')
  def expect(selector,text):assert text in page.locator(selector).first.inner_text(),(selector,text,page.locator(selector).first.inner_text())
  def shot(label):
   page.screenshot(path=('public-' if public else '')+name+'-'+label+'.png',full_page=True)
   assert page.evaluate('document.body.scrollWidth<=innerWidth')
  def study(i,ans):
   page.wait_for_selector('#answer')
   if i%2:expect('.cue','_____')
   page.fill('#answer',ans)
   tap('form button')
   expect('#feedback','答对了')
   tap('form button')
  page.goto(base+'/pet/',wait_until='networkidle')
  print(name,page.url,errors)
  page.wait_for_selector('#say')
  expect('h1','Missing Key')
  assert page.locator('.word').count()==6
  shot('day1')
  bank=page.evaluate("async()=>await (await fetch('words.json')).json()")
  tap('#reviews summary');tap('#library');expect('#found',str(len(bank)))
  page.check('#hot');expect('#found',str(sum(bool(x[4]) for x in bank)))
  page.fill('#search','earn money');expect('#found','1 条')
  page.uncheck('#hot');page.fill('#search','')
  for i,n in enumerate([200,200,200,170,429]):
   page.select_option('#part', ['r1','r2','r3','r4','p'][i]);expect('#found',str(n))
  page.select_option('#topic',label='其他短语');expect('#found','11 条')
  act('home');tap('.word');expect('#sheet','水族馆');expect('blockquote','Saturday');act('close')
  page.select_option('#speed','0.7')
  tap('#say');page.wait_for_timeout(240)
  print(name,'audio status',page.locator('#audioStatus').inner_text())
  expect('#say','暂停');tap('#say');expect('#say','继续')
  assert not page.evaluate('speechSynthesis.speaking')
  tap('#say');expect('#say','暂停')
  page.select_option('#speed','1')
  act('restart');expect('#audioStatus','第 1')
  tap('#say');listen(page)
  act('read')
  page.fill('#answer','aquariom');tap('form button');expect('#feedback','再试')
  page.reload();page.wait_for_selector('#answer')
  assert page.input_value('#answer')=='aquariom'
  for i,ans in enumerate(['Aquarium!','look  for','curious','octopus','find out','mystery']):
   if i==1:shot('gap')
   study(i,ans)
  page.fill('#draft','Hello.');act('typed');expect('#feedback','原形')
  page.fill('#draft','I saw a shark at the aquarium.')
  act('typed');expect('li button','明天再练');act('rate');expect('li button','记住了')
  act('finish');expect('h1','完成');page.reload()
  page.wait_for_selector('[data-do=archive]');expect('.exercise','明天复习 6');expect('.exercise','shark')
  shot('complete');act('archive');act('home')
  page.clock.set_fixed_time(datetime.datetime(2026,12,23,1,tzinfo=datetime.timezone.utc))
  page.reload(wait_until='networkidle');page.wait_for_selector('#say')
  expect('h1','A Hat for Two');expect('.readerDay','待复习 6')
  shot('day2');act('read');expect('.tag','到期复习');expect('.cue','_____');study(1,'aquarium')
  page.goto(base+'/learning/',wait_until='networkidle')
  assert page.locator('a[href="/pet/"]').count()>=1
  assert not errors,errors
  print(name,'PASS: search, audio controls, recall, gaps, retry, written sentence, self assessment, reload, next-day review, entry link')
  browser.close()
