"""Check built PET in temporary touch contexts. No requests to the learner API."""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from learn_audio import silent

url=sys.argv[1].rstrip('/')+'/pet/'
out=Path(os.environ.get('QA','.'))
legacy="""{
 for(const [o,k] of [[Object,'hasOwn'],[Object,'fromEntries'],[Array.prototype,'at'],
 [window,'structuredClone'],[Crypto.prototype,'randomUUID'],[String.prototype,'replaceAll'],
 [HTMLDialogElement.prototype,'showModal'],[HTMLDialogElement.prototype,'close'],[Element.prototype,'replaceChildren']])
 delete o[k];
}"""
fixture="""{
 if(!localStorage.getItem('pet.readers.v1')){
 localStorage.setItem('pet.readers.v1',JSON.stringify({active:'first',people:[{id:'first',name:'Morning'}]}));
 localStorage.setItem('pet.morning.v1',JSON.stringify({items:{},next:1,writes:[{idx:0,date:20001}],history:{a:[20001,'p-1','gap','a',false]}}));
 }
}"""
with sync_playwright() as pw:
 for spec in sys.argv[2:] or ['webkit-820','webkit-1180','chrome-1180']:
  engine,width=spec.split('-')
  b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(channel='chrome',args=['--mute-audio'])
  def page():
   p=b.new_page(is_mobile=True,has_touch=True,viewport=dict(width=int(width),height=2000-int(width)),service_workers='block')
   p.set_default_timeout(14000)
   silent(p)
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.route('**/api/pet*',lambda r:r.abort())
   p.add_init_script("""{
    const real=window.fetch;window.apiCalls=0;
    window.fetch=function(url,...args){
      if(String(url).includes('/api/pet')){window.apiCalls++;return new Promise(()=>{});}
      return real.call(window,url,...args);
    };
   }""")
   p.add_init_script(fixture)
   return p
  errors=[]
  p=page()
  p.add_init_script(legacy)
  p.route('**/*.*',lambda r:r.fallback() if r.request.is_navigation_request() or '/api/pet' in r.request.url else r.abort())
  # Hosting may serve the same HTML at /pet without a redirect.
  p.route(url.rstrip('/'),lambda r:r.fulfill(content_type='text/html',body=p.request.get(url).body()),times=1)
  p.goto(url.rstrip('/'),wait_until='domcontentloaded')
  assert p.evaluate("document.baseURI===location.origin+'/pet/'")
  p.wait_for_selector('#say',timeout=3000)
  assert p.inner_text('#readerName')=='Morning' and 'DAY 02' in p.inner_text('#work')
  assert p.evaluate("""document.documentElement.scrollWidth<=innerWidth && getComputedStyle(document.body).fontSize==='18px' && document.querySelector('#reader svg').getBoundingClientRect().width===22""")
  assert p.evaluate("JSON.parse(localStorage['pet.morning.v1']).history.a[3]==='a'")
  p.screenshot(path=out/(spec+'-blocked.png'))
  p.tap('#reader');p.wait_for_selector('#readers.legacyDialog[open]')
  p.tap('#readers [data-back]');p.wait_for_selector('#readers',state='hidden')
  p.tap('#reviews summary');p.tap('#library');p.wait_for_selector('#search')
  p.tap('#reviews summary');p.tap('#library');p.wait_for_selector('#say')
  assert p.evaluate("window.apiCalls>0") and not errors,errors
  print('PASS',spec,'legacy features absent, secondary resources blocked and API stalled, Day 2 preserved, dialogs and library')
  p.close()
  # Simulate a stalled script, then let a manual retry load the actual response.
  p=page()
  html=p.request.get(url).text()
  assert '<script data-course=' in html
  p.route(url,lambda r:r.fulfill(content_type='text/html',body=html.split('<script data-course=')[0]),times=1)
  p.goto(url)
  p.wait_for_selector('#retryOpen',timeout=12500)
  assert not p.is_visible('#say') and '网络' in p.inner_text('#opening')
  p.screenshot(path=out/(spec+'-retry.png'))
  p.tap('#retryOpen');p.wait_for_selector('#say')
  assert 'DAY 02' in p.inner_text('#work')
  print('PASS',spec,'10s timeout, tap retry, restored Day 2')
  p.wait_for_function("""()=>new Promise(resolve=>{
   const req=indexedDB.open('pet.public.course.v1',1);
   req.onsuccess=()=>{
     const db=req.result;
     if(!db.objectStoreNames.contains('release')){db.close();return resolve(false);}
     const get=db.transaction('release').objectStore('release').get('current');
     get.onsuccess=()=>resolve(get.result?.version===document.querySelector('script[data-course]').dataset.course);
     db.close();
   };
  })""")
  # Hold the tail of the release response. Only the cached snapshot can render.
  p.route(url,lambda r:r.fulfill(content_type='text/html',body=html.split('<script type="application/json"')[0]+'<script src="hold.js"></script>'),times=1)
  p.route('**/hold.js',lambda r:None)
  p.reload(wait_until='commit');p.wait_for_selector('#say',timeout=4000)
  assert p.evaluate("document.readyState==='loading' && !document.getElementById('petCourse')")
  assert 'DAY 02' in p.inner_text('#work') and not errors,errors
  print('PASS',spec,'warm cache before course payload, history preserved, no script errors')
  b.close()
