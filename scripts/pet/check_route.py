from playwright.sync_api import sync_playwright
import sys
from learn_audio import silent
url=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8774').rstrip('/')+'/pet/'
keys=['aquarium|give up|captain|by hand|treasure hunt','instrument|make up|documentary|forecast|set off','destination|try on|dessert|sign up for|author','moth|instead of|reduce|keep in touch with|confidence']
with sync_playwright() as pw:
 b=pw.webkit.launch()
 p=b.new_page(viewport={'width':820,'height':1180},has_touch=True,is_mobile=True)
 silent(p);p.set_default_timeout(15000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
 p.add_init_script("""{const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){window.track=this;return play.call(this)}}""")
 p.goto(url)
 p.wait_for_selector('#say')
 p.tap('.taskToggle')
 def act(op):p.locator('[data-do='+op+']').first.tap()
 def week(i):p.tap(f'[data-do=week][data-id="{i}"]')
 for i in range(4):
  week(i)
  assert p.locator('.node').count()==(7 if i<3 else 9)
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
  act('challenge')
  for term in keys[i].split('|'):
   p.fill('#roundForm input',term);p.tap('#roundForm button')
  p.wait_for_selector('[data-round=again]')
  assert '10 / 10' in p.inner_text('#round')
  p.tap('[data-round=close]')
  for n in range(i*7, i*7+(7 if i<3 else 9)):
   p.tap(f'.node[data-id="{n}"]')
   assert p.locator('.word').count()==6
   assert p.locator('.meaning:visible').count()>=6
   if n in [7,14,21,29]:
    act('play')
    p.wait_for_function(f'window.track && !track.paused && track.currentTime>.18 && track.currentSrc.endsWith("/{n+1:02}.mp3")')
    act('play')
    if n==29:p.screenshot(path=('live-' if url.startswith('https') else '')+'day30.png')
   if n:act('home')
  print('PASS week',i+1,flush=True)
 p.reload();p.wait_for_selector('#say')
 assert p.evaluate("Object.values(JSON.parse(localStorage.getItem('pet.morning.v1')).rounds).every(x=>x.done&&x.right===5)")
 act('badges');assert p.locator('.award').count()==34
 assert p.evaluate("new Set([...document.querySelectorAll('.award .medal svg')].slice(0,30).map(el=>el.innerHTML)).size===30")
 p.screenshot(path=('live-' if url.startswith('https') else '')+'collection.png')
 assert not errors,errors
 print('PASS 30 stories, 4 challenges, 34 badges, new story playback and reload')
 b.close()
