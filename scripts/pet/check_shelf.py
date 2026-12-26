"""Only disposable browser data. No network access to learning APIs."""
import sys, os
from pathlib import Path
from playwright.sync_api import sync_playwright
from learn_audio import instrument
base=sys.argv[1].rstrip('/')+'/pet/'
out=Path(os.environ.get('QA','.'))
env='live' if base.startswith('https') else 'local'
with sync_playwright() as pw:
 for name,w,h in [('chrome',1180,820),('webkit',820,1180),('webkit',390,844)]:
  browser=pw.webkit.launch() if name=='webkit' else pw.chromium.launch(channel='chrome',args=['--mute-audio'])
  p=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,timezone_id='Asia/Shanghai',service_workers='block')
  p.set_default_timeout(8000)
  instrument(p,False)
  errors=[]
  p.on('pageerror',lambda err:errors.append(str(err)))
  def endpoint(route):
   body=route.request.post_data_json
   if body['op']=='view':
    members=[dict(name=n,avatar=0,today=0,total=score,week=score,days=1,stories=i+2,badges=3,challenges=[None]*4) for i,(n,score) in enumerate([('Mia',48),('Alex',52)])]
    route.fulfill(json=dict(code='TEST2222',currentWeek=0,lessonCount=30,members=members))
   else:route.fulfill(status=503,json={})
  p.route('**/api/pet*',endpoint)
  def tap(q):p.locator(q).first.tap()
  def act(op):tap('[data-do='+op+']')
  def shot(label):
   p.screenshot(path=out/f'{env}-{name}-{w}-{label}.png')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),label
   assert not errors,errors
  p.goto(base);p.wait_for_selector('#say');shot('fresh')
  assert p.is_disabled('[data-do=challenge]')
  act('expand')
  assert p.is_disabled('.node[data-id="1"]')
  tap('[data-do=week][data-id="3"]')
  assert p.is_disabled('[data-do=challenge]') and '第 4 周' in p.inner_text('[data-do=challenge]')
  shot('week')
  p.goto(base+'#story-4')
  p.wait_for_selector('#say')
  assert 'Missing Key' in p.inner_text('#app')
  p.evaluate("""async()=>{
   const {day,prepare,openDay,fresh,save}=await import('./core.js');
   const lessons=await (await fetch('lessons.json')).json();
   prepare(await (await fetch('words.json')).json(),lessons);
   const s=fresh(),d=day();
   s.next=2;s.writes=[0,1].map(i=>({idx:i,date:d-2+i,id:lessons[i].ids[0],text:'I like this story'}));
   const a=openDay(s,lessons,d);
   a.stage='done';a.pos=a.queue.length;a.composed=true;
   s.writes.push({idx:2,date:d,id:a.ids[0],text:'I would look for from the desk At the aquarium,'});
   s.next=3;s.avatar=0;
   for(const i of [0,1,2])for(const k of lessons[i].ids)s.items[k]={start:d,due:d+1,seen:1,again:false};
   s.mistakes={'r4-8':{mode:'recall',count:2,last:'aqarim',passed:false,date:d},'p-166':{mode:'gap',count:3,last:'look fro',passed:false,date:d}};
   s.race={code:'TEST2222',name:'Mia',token:'a'.repeat(64),pending:[]};
   save(localStorage,s);
   localStorage.setItem('pet.readers.v1',JSON.stringify({active:'first',people:[{id:'first',name:'Mia'}]}));
  }""")
  p.reload();p.wait_for_selector('.swimmer')
  assert '我的造句' in p.inner_text('#work') and 'under the desk.' in p.inner_text('#work')
  assert p.inner_text('.swimmer:first-child b')=='Alex'
  shot('done')
  assert p.is_visible('#listenOpen') and not p.evaluate('reviews.open')
  tap('#listenOpen');p.wait_for_selector('#listenPlay')
  assert p.locator('#listenQueue button').count()==3
  tap('#listenExit');act('tomorrow');assert '明天见' in p.inner_text('#work')
  tap('#reader');assert p.is_visible('#guard') and '知道小名' in p.inner_text('#readers');tap('[data-back]')
  tap('#motivation summary');act('room')
  p.wait_for_selector('#ranks .mine')
  assert '4 分' in p.inner_text('#ranks .mine') and 'TEST2222' not in p.inner_text('#contest')
  tap('[data-race=mask]');assert 'TEST2222' in p.inner_text('#contest')
  tap('[data-race=today]');assert '今天还没人得分' in p.inner_text('#ranks')
  tap('[data-race=back]')
  tap('#motivation summary');act('badges');tap('[data-do=filterBadge][data-id="1"]')
  assert p.locator('.award:visible').count()==4
  shot('wall');act('closeWall')
  act('challenge');assert p.is_disabled('#roundForm button')
  tap('[data-round=hint]');tap('[data-round=skip]');p.reload();p.wait_for_selector('#roundForm')
  for ans in ('give up','captain','by hand','treasure hunt','aquarium'):
   p.fill('#roundForm input',ans);tap('#roundForm button')
  assert '12 / 15' not in p.inner_text('#round') and '8 / 10' in p.inner_text('#round')
  tap('[data-round=close]')
  act('archive');assert not p.is_visible('#swim') and not p.is_visible('.meaning')
  p.locator('.sentence').first.tap(position={'x':12,'y':13});assert p.is_visible('.meaning')
  tap('#zhSwitch');assert p.inner_text('#zhSwitch')=='隐藏中文'
  shot('read');act('terms');assert p.locator('#terms button').count()==6
  tap('.reread [data-do=archive]');act('home')
  tap('#reviews summary');tap('#errors')
  assert not p.is_visible('#swim') and p.locator('.notebook mark').count()>=2
  shot('errors');act('retryAll')
  for ans in ('look for','aquarium'):
   p.fill('#answer',ans);tap('#answerForm button');tap('#answerForm button')
  assert '已订正 2' in p.inner_text('#app')
  tap('#reviews summary');tap('#library');p.reload();p.wait_for_selector('#found')
  assert '1199' in p.inner_text('#found')
  p.select_option('#learned','done');assert '18 条' in p.inner_text('#found')
  p.select_option('#alpha','A');tap('#results button')
  assert '参考音标' in p.inner_text('#sheet') and p.is_visible('blockquote')
  act('favorite');act('close');p.select_option('#learned','star')
  assert '1 条' in p.inner_text('#found')
  shot('library');act('home')
  tap('#listenOpen');p.wait_for_selector('#listenCount')
  assert '一轮' in p.inner_text('#listenCount')
  p.select_option('#listenOrder','order');assert p.locator('#listenQueue button').count()==3
  tap('#listenPlay');p.wait_for_function("window.track && track.muted && track.currentTime>0")
  shot('listen');tap('#listenPlay');tap('#listenCards')
  assert p.inner_text('#listenIPA') and p.locator('#listenQueue button').count()==18
  tap('#listenHide');p.select_option('#listenTimer','5');tap('#listenExit')
  assert p.evaluate("JSON.parse(localStorage['pet.morning.v1']).next===3")
  assert not errors,errors
  print('PASS',name,w,'locks, progress, account, board, badges, skip/reload, reread, corrections, dictionary, muted audio')
  browser.close()
