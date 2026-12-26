"""Silent browser checks. All learner requests are intercepted, including on production."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from learn_audio import instrument
url=sys.argv[1].rstrip('/')+'/pet/'
out=Path(os.environ.get('QA','.'))
with sync_playwright() as pw:
 for engine,width,height in [('webkit',820,1180),('webkit',1180,820),('chrome',1180,820)]:
  if len(sys.argv)>2 and (engine+'-'+str(width)) not in sys.argv[2:]:continue
  browser=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(channel='chrome',args=['--mute-audio'])
  tab=browser.new_page(viewport={'width':width,'height':height},has_touch=True,is_mobile=True,timezone_id='Asia/Shanghai',service_workers='block')
  tab.set_default_timeout(20000)
  instrument(tab,fast=False)
  errors=[]
  tab.on('pageerror',lambda e:errors.append(str(e)))
  tab.route('**/api/pet*',lambda r:r.fulfill(status=503,json={}))
  tab.add_init_script("""window.heard=0;document.addEventListener('pet-heard',()=>window.heard++)""")
  tap=lambda name:tab.locator('#'+name).tap()
  wait=tab.wait_for_function
  text=lambda name:tab.inner_text('#'+name)
  def play(path):
   wait("window.track && track.currentSrc.includes('"+path+"') && !track.paused && track.currentTime>.06 && track.muted")
  def fit():
   assert tab.evaluate('listenPanel.scrollWidth<=listenPanel.clientWidth && listenExit.getBoundingClientRect().bottom<innerHeight && document.documentElement.scrollWidth<=innerWidth')
  def shortcut():
   assert tab.locator('#listenOpen').count()==1 and tab.is_enabled('#listenOpen')
   assert tab.is_visible('#listenOpen') and not tab.evaluate('reviews.open')
   assert tab.evaluate('''()=>{
    const b=listenOpen.getBoundingClientRect()
    return b.width>=44 && b.height>=44 && b.top>=0 && b.bottom<=innerHeight &&
      listenOpen.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
   }''')
  tab.goto(url);tab.wait_for_selector('#say');shortcut()
  tap('listenOpen')
  assert tab.is_visible('#listenEmpty') and not tab.is_visible('#listenPlay')
  tap('listenExit')
  tab.evaluate("""async()=>{
   const {day,fresh,save}=await import('./core.js')
   const s=fresh()
   s.next=2;s.writes=[{idx:0,date:day()-3},{idx:2,date:day()-1}]
   save(localStorage,s)
   localStorage.setItem('pet.readers.v1',JSON.stringify({active:'first',people:[{id:'first',name:'Morning'},{id:'other',name:'Other'}]}))
  }""")
  tab.reload();tab.wait_for_selector('#say');shortcut()
  stored=lambda:tab.evaluate("localStorage['pet.morning.v1']")
  prior=stored()
  tab.screenshot(path=out/f'{engine}-{width}-home.png')
  tap('listenOpen');fit()
  wait("location.hash==='#listenPanel' && listenPanel.open")
  assert '2 篇' in text('listenStories') and '12 张' in text('listenCards')
  tap('listenPlay');play('stories/03.mp3')
  tab.screenshot(path=out/f'{engine}-{width}-story.png')
  tap('listenPlay');wait('track.paused')
  # WebKit can settle on a different frame immediately after pausing.
  tab.wait_for_timeout(500);pos=tab.evaluate('track.currentTime')
  tab.wait_for_timeout(300)
  paused,end=tab.evaluate('[track.paused,track.currentTime]')
  print('Paused position',pos,end)
  assert paused and end==pos
  tab.select_option('#listenSpeed','0.85');tap('listenPlay');wait('track.currentTime>'+str(pos+.05)+' && track.playbackRate===.85')
  tab.evaluate('track.playbackRate=8');play('stories/01.mp3')
  tap('listenPrev');play('stories/03.mp3')
  tap('listenNext');play('stories/01.mp3')
  tab.evaluate('track.playbackRate=8');play('stories/03.mp3')
  print('PASS',engine,width,'empty state, yesterday, pause, rate, next, previous, automatic round boundary')
  tab.select_option('#listenSpeed','1')
  tap('listenCards');play('/words/')
  word=text('listenTitle')
  wait("listenPanel.dataset.phase==='gap'")
  assert text('listenSub')==''
  tap('listenPlay');tab.wait_for_timeout(2180)
  assert tab.evaluate("listenPanel.dataset.phase==='gap' && track.paused")
  tap('listenPlay')
  wait("listenPanel.dataset.phase==='second' && !track.paused")
  assert text('listenTitle')==word and text('listenSub')==''
  wait("listenPanel.dataset.phase==='meaning'");fit()
  assert text('listenSub')
  tab.screenshot(path=out/f'{engine}-{width}-card.png')
  wait("listenPanel.dataset.phase==='first'")
  assert text('listenTitle')!=word
  tap('listenNext');tap('listenPrev')
  tap('listenExit');wait('!listenPanel.open')
  assert tab.evaluate('track.paused && window.heard===0') and prior==stored()
  print('PASS',engine,width,'card plays twice, pause timer, meaning, auto-advance, exit, unchanged progress')
  tab.route('**/pet/audio/**/*.mp3',lambda r:r.fulfill(status=404,body=''))
  tap('listenOpen');tap('listenPlay')
  wait("speechSynthesis.speaking && listenStep.textContent.includes('设备语音')")
  tap('listenPlay');wait('!speechSynthesis.speaking')
  tap('listenCards');tap('listenPlay')
  wait("speechSynthesis.speaking && listenStep.textContent.includes('设备语音')")
  tap('listenExit');wait('!listenPanel.open')
  assert not tab.evaluate('speechSynthesis.speaking') and prior==stored()
  tap('reader');tab.locator('[data-person=other]').tap();tap('listenOpen')
  assert tab.is_visible('#listenEmpty')
  assert not errors,errors
  print('PASS',engine,width,'simulated speech fallback for both modes, account isolation, layout, no script errors')
  browser.close()
