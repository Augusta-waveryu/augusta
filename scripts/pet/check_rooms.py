"""Run three isolated learners plus two organisers against the same deployed API."""
from playwright.sync_api import sync_playwright
from learn_audio import instrument,listen
import sys,json,os
# Consume only disposable fixture credentials from a private file outside the site.
with open(os.environ['PET_TEST_ROOMS']) as f:fixtures=json.load(f)
assert len(fixtures)==2 and fixtures[0]['code']!=fixtures[1]['code']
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
 def act(p,k):
  if k=="room":p.tap("#motivation summary")
  p.locator('[data-do="'+k+'"]').first.tap()
 def sync(p):p.locator('#contest [role=status]').filter(has_text='已同步').wait_for()
 links={}
 def open_admin(p):
  p.goto(links[p],wait_until='domcontentloaded')
  sync(p)
  assert '#' not in p.url and '?' not in p.url
  assert '家长组织台' in p.inner_text('#contest')
  assert '累计总榜' in p.inner_text('#contest') and '长期学习' in p.inner_text('#ranks')
  assert p.evaluate("!JSON.stringify(localStorage).includes('adminKey')&&!sessionStorage.length")
 def load_fixture(p,index):
  assert '组织台' not in p.inner_text('body')
  act(p,'room')
  assert not p.locator('#privateLink,[data-race=create]').count()
  assert '管理链接' not in p.inner_text('#contest') and '建房' not in p.inner_text('#contest')
  assert p.evaluate("""async()=> (await fetch('/api/pet',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({op:'create',version:2})})).status===403""")
  op(p,'back')
  fixture=fixtures[index]
  code=fixture['code']
  links[p]=url+'manage.html#room='+code+'&key='+fixture['adminKey']
  p.goto(url+'manage.html#room='+code)
  p.wait_for_selector('text=请使用家长保存的完整管理链接。')
  assert not p.locator('.roomCode').count()
  open_admin(p)
  assert not p.locator('#ranks li').count()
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
 code=load_fixture(host,0)
 try:
  other=load_fixture(host2,1)
  assert code!=other
  print('PASS no public room creation in UI or API, loaded two private fixtures')
  players=[]
  for i,name in enumerate(['Pine','Mint','Oak']):
   p=device([webkit,chrome,webkit][i])
   players.append(p)
   if i!=2:
    p.tap('#reader');p.fill('#nickname',name);p.tap('#signup button')
   assert p.locator('[data-do=room]').count()==1 and p.text_content('[data-do=room]')=='加入小组'
   assert p.locator('#swim').is_hidden() and p.locator('#syncHint').is_hidden()
   act(p,'room')
   if i==2:
    assert p.locator('#joinRoom [name=name]').count()==1
    p.fill('[name=name]',name)
   else:
    assert not p.locator('#joinRoom [name=name]').count()
    assert p.inner_text('#joinName')==name
   assert p.locator('#joinRoom .portraitGrid .petFace').count()==24
   assert p.evaluate("document.body.scrollWidth<=innerWidth && document.querySelector('#joinRoom .portraitGrid').scrollWidth<=document.querySelector('#joinRoom .portraitGrid').clientWidth")
   icon=[6,23,2][i]
   choice=p.locator('#joinRoom [name=icon]').nth(icon)
   choice.tap()
   assert choice.is_checked() and p.inner_text('#chosenAvatar')==choice.get_attribute('aria-label')
   if i!=2:p.screenshot(path=prefix+'join-'+name+'.png')
   p.fill('[name=code]',code)
   p.tap('#joinRoom [type=submit]')
   sync(p)
   assert p.inner_text('#readerName')==name
   assert not p.locator('#joinRoom').count()
   op(p,'back')
   assert p.locator('[data-do=room]').count()==1 and p.text_content('[data-do=room]')=='我的房间'
   assert '加入小组' not in p.inner_text('body') and p.locator('#syncHint').is_visible()
   assert p.locator('#swim .mine .petFace').get_attribute('data-avatar')==str(icon)
   p.reload();p.wait_for_selector('#swim .mine')
   assert p.inner_text('#readerName')==name and p.text_content('[data-do=room]')=='我的房间'
   if i==2:
    p.tap('#reader');p.tap('[data-mode]');p.fill('#nickname','Local Oak');p.tap('#signup button')
    assert p.inner_text('#readerName')=='Local Oak'
    p.wait_for_selector('#swim .mine')
    assert p.inner_text('#swim .mine').startswith('Oak')
    p.tap('#reader');p.fill('#nickname','Maple');p.tap('#signup button')
    assert p.text_content('[data-do=room]')=='加入小组' and p.locator('#swim').is_hidden()
    assert p.locator('#sharedHint').is_visible()
    p.tap('#reader');p.locator('.person').filter(has_text='Local Oak').tap()
    p.wait_for_selector('#swim .mine')
    assert p.text_content('[data-do=room]')=='我的房间'
  print('PASS WebKit + Chrome nickname reuse, first nickname persisted, avatars 6/23/2, switch and rename keep membership')
  print('Joined 3 separate contexts')
  p=players[0]
  listen(p);act(p,'read')
  for text in ['aquarium','look for','curious','octopus','find out','mystery']:
   p.fill('#answer',text);p.tap('#answerForm button');p.tap('#answerForm button')
  p.fill('#draft','I saw a fish at the aquarium.')
  act(p,'typed');act(p,'finish')
  p.wait_for_function("!JSON.parse(localStorage.getItem('pet.morning.v1')).race.pending.length")
  # The learner can follow the suggestion or pick another future story.
  bank=p.evaluate("async()=>Object.fromEntries((await (await fetch('words.json')).json()).map(r=>r.slice(0,2)))")
  assert '今天完成啦，接下来自己选。' in p.inner_text('#work')
  assert '今天读了 1 篇 · 学了 6 个新词' in p.inner_text('#work')
  act(p,'extra')
  act(p,'pauseExtra');p.reload()
  act(p,'resumeExtra')
  session=p.evaluate("JSON.parse(localStorage.getItem('pet.morning.v1')).session")
  assert session['idx']==1 and session['ids']==session['queue']
  listen(p);act(p,'read')
  for key in session['ids']:
   p.fill('#answer',bank[key]);p.tap('#answerForm button');p.tap('#answerForm button')
  p.fill('#draft','I can use '+bank[session['ids'][0]]+' in a sentence.')
  act(p,'typed');act(p,'finish')
  p.wait_for_function("!JSON.parse(localStorage.getItem('pet.morning.v1')).race.pending.length")
  def capped():
   p.wait_for_selector('[data-do=todayWords]')
   assert '今天学得真棒！明天再来吧' in p.inner_text('#work')
   assert '今天读了 2 篇 · 学了 12 个新词' in p.inner_text('#work')
   assert not p.locator('[data-do=extra],[data-do=resumeExtra],#say').count()
   assert p.evaluate("document.body.scrollWidth<=innerWidth")
  capped()
  p.screenshot(path=prefix+'extra-portrait.png')
  p.set_viewport_size({'width':1180,'height':820})
  p.reload();capped()
  assert not p.inner_text('#toast')
  assert p.locator('.node[data-state="已完成"]').count()==2
  act(p,'expand');assert p.is_disabled('.node[data-id="2"]');capped();act(p,'expand')
  act(p,'todayWords')
  assert p.locator('#work li').count()==12
  act(p,'home');act(p,'browse');p.wait_for_selector('#search')
  p.tap('#reviews summary');p.tap('#library');capped()
  p.screenshot(path=prefix+'extra.png')
  assert p.evaluate("""async()=>{
    const r=JSON.parse(localStorage.getItem('pet.morning.v1')).race;
    const response=await fetch('/api/pet',{method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({op:'submit',code:r.code,token:r.token,event:{type:'day',n:3,stories:3,
      date:Math.floor((Date.now()+28800000)/86400000),right:6,badges:4,wrote:true,review:false}})});
    return response.status===409 && (await response.json()).error.includes('明天再来');
  }""")
  p.clock.set_fixed_time((p.evaluate('Date.now()')+86400000)/1000)
  p.reload();p.wait_for_selector('#say')
  assert '待复习 12' in p.inner_text('.readerDay')
  assert p.evaluate("""()=>{
    const s=JSON.parse(localStorage.getItem('pet.morning.v1')),a=s.session;
    return a.idx===2 && a.queue.length===18 && new Set(a.queue).size===18 &&
       Object.keys(s.badges).sort().join(',')==='day1,day2';
  }""")
  act(p,'read')
  assert '到期复习' in p.inner_text('#work .tag')
  print('PASS WebKit portrait + landscape, pause/resume, cap after 2, third blocked in UI and API, 12 due tomorrow, next lesson 3')
  for child in players[1:]:
   assert child.is_disabled('[data-do=challenge]')
   child.evaluate('''()=>{const s=JSON.parse(localStorage['pet.morning.v1']);s.next=1;s.writes=[{date:s.session.date,idx:0,id:'r4-8',text:'I like the aquarium.'}];s.session.stage='done';localStorage['pet.morning.v1']=JSON.stringify(s)}''')
   child.reload();child.wait_for_selector('[data-do=challenge]:enabled')
  submit_round(players[1],0);submit_round(players[2],2)
  expected={'Pine':25,'Mint':10,'Oak':6}
  print('Completed daily tasks and two different weekly results')
  open_admin(host);open_admin(host2)
  assert host.locator('#ranks li').count()==3
  assert not host.locator('#ranks .swimmer').count()
  assert '完成 1 天 · 已读 2 篇 · 徽章 2 枚' in host.locator('#ranks li').filter(has_text='Pine').inner_text()
  host.wait_for_selector('#analysis tbody tr')
  assert host.locator('#analysis tbody tr').count()==3
  assert host.locator('#analysis .daily').count()==14
  assert '2 篇' in host.locator('#analysis .overview').inner_text()
  assert '3 人' in host.locator('#analysis .overview').inner_text()
  assert host.locator('.challengeRows>div').first.inner_text().find('平均 8 分')>=0
  host.tap('[data-sort=stories]')
  assert 'Pine' in host.locator('#analysis tbody tr').first.inner_text()
  host2.wait_for_selector('#metrics p')
  assert '还没有同学加入' in host2.inner_text('#metrics')
  print('PASS organiser sees 2 stories, 2 badges, 1 day, 14-day trend, challenges and isolated empty room')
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
  assert replay.locator('#swim .swimmer').filter(has_text='Pine').get_attribute('data-stories')=='2'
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
    for(const op of ['manage','close','analytics']){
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
  assert sorted(err[1] for err in errors)==[403,403,403,403,403,403,403,409],errors
  print('PASS: private management, locked on reload, missing/invalid key, no management using learner identity')
  op(host,'visibility')
  host.wait_for_selector('text=向同学开放榜单和泳道')
  replay.goto(url);act(replay,'room')
  replay.wait_for_selector('text=家长已收起榜单和泳道。你的学习记录仍会保存。')
  assert replay.is_hidden('#swim') and replay.locator('#ranks li').count()==0
  op(host,'visibility')
  host.wait_for_selector('text=向同学隐藏榜单和泳道')
  op(replay,'refresh');replay.wait_for_selector('#ranks li')
  assert replay.locator('#ranks li').count()==3
  print('PASS organiser can disable and re-enable leaderboard and lanes')
  op(host,'exit')
  host.wait_for_selector('text=已退出管理。')
  assert not host.locator('#ranks').count()
  print('PASS: today/week/all-time, reload, idempotent replay, foreign room token rejected')
 finally:
  if 'other' in locals():close(host2)
  close(host)
  print('Test rooms closed')
  chrome.close();webkit.close()
