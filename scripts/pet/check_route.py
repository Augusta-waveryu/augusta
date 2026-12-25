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
 p.route('**/api/pet*',lambda r:r.abort())
 p.goto(url)
 p.wait_for_selector('#say')
 p.tap('.taskToggle')
 def act(op):p.locator('[data-do='+op+']').first.tap()
 def week(i):p.tap(f'[data-do=week][data-id="{i}"]')
 total=p.evaluate("async()=> (await (await fetch('lessons.json')).json()).length")
 extra=p.evaluate("""async()=>{
  const {course}=await import('./month.js'),{prepare}=await import('./core.js');
  const ls=await (await fetch('lessons.json')).json(),words=prepare(await (await fetch('words.json')).json(),ls);
  return course(ls,words).rounds.slice(4).map(set=>set.map(([k])=>words.get(k).en).join('|'));
 }""")
 keys+=extra
 assert p.locator('[data-do=week]').count()==len(keys)
 assert p.is_disabled('[data-do=challenge]')
 p.evaluate('''async()=>{
  const ls=await (await fetch('lessons.json')).json(),s=JSON.parse(localStorage['pet.morning.v1']);
  s.next=ls.length;s.writes=ls.map((l,i)=>({idx:i,date:s.session.date-ls.length+i,id:l.lines.join(' ').match(/\\[([\\w-]+)\\]/)[1],text:''}));
  s.session=null;localStorage['pet.morning.v1']=JSON.stringify(s);
 }''')
 p.reload();p.wait_for_selector('.node')
 for i in range(len(keys)):
  week(i)
  first=i*7 if i<4 else 30+(i-4)*7
  size=min(9 if i==3 else 7,total-first)
  assert p.locator('.node').count()==size
  assert p.evaluate('document.body.scrollWidth<=innerWidth')
  act('challenge')
  for term in keys[i].split('|'):
   p.fill('#roundForm input',term);p.tap('#roundForm button')
  p.wait_for_selector('[data-round=again]')
  assert '10 / 10' in p.inner_text('#round')
  p.tap('[data-round=close]')
  for n in range(first,first+size):
   p.tap(f'.node[data-id="{n}"]')
   assert p.locator('.word').count()==6
   assert not p.locator('.meaning:visible').count();p.tap('#zhSwitch');assert p.locator('.meaning:visible').count()>=6
   if n in [7,14,21,29,total-1]:
    act('play')
    p.wait_for_function(f'window.track && !track.paused && track.currentTime>.18 && track.currentSrc.endsWith("/{n+1:02}.mp3")')
    act('play')
    if n==29:p.screenshot(path=('live-' if url.startswith('https') else '')+'day30.png')
   act('home')
  print('PASS week',i+1,flush=True)
 p.reload();p.wait_for_selector('.node')
 assert p.evaluate("Object.values(JSON.parse(localStorage.getItem('pet.morning.v1')).rounds).every(x=>x.done&&x.right===5)")
 p.tap('#motivation summary');act('badges');assert p.locator('.award').count()==total+4
 assert p.evaluate("new Set([...document.querySelectorAll('.award .medal svg')].slice(0,30).map(el=>el.innerHTML)).size===30")
 p.screenshot(path=('live-' if url.startswith('https') else '')+'collection.png')
 assert not errors,errors
 print('PASS all stories, challenges, badges, new story playback and reload',total,len(keys),total+4)
 b.close()
