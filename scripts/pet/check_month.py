from playwright.sync_api import sync_playwright
from datetime import datetime,timedelta,timezone
import sys
from learn_audio import silent
url=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8774').rstrip('/')+'/pet/'
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome')
 p=b.new_page(viewport=dict(width=1180,height=820),has_touch=True,is_mobile=True,timezone_id='Asia/Taipei')
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
 silent(p);p.set_default_timeout(18000)
 # Accelerate decoded media in tests only. End callbacks and scoring are unchanged.
 p.add_init_script("""{
 const orig=HTMLMediaElement.prototype.play;
 HTMLMediaElement.prototype.play=function(){this.defaultPlaybackRate=this.playbackRate=14;return orig.call(this)}
 }""")
 start=datetime(2026,12,22,1,tzinfo=timezone.utc)
 p.clock.set_fixed_time(start)
 p.goto(url)
 p.wait_for_selector('#say')
 bank=p.evaluate("async()=>Object.fromEntries((await (await fetch('words.json')).json()).map(r=>r.slice(0,2)))")
 total=p.evaluate("async()=> (await (await fetch('lessons.json')).json()).length")
 for i in range(total+15):
  if i:
   p.clock.set_fixed_time(start+timedelta(days=i))
   p.evaluate("window.dispatchEvent(new Event('pageshow'))")
  if i<total:
   assert p.locator('.node[aria-current=step]').get_attribute('data-id')==str(i)
   p.tap('#say')
   p.wait_for_selector('.node[aria-current=step] .steps span:first-child.checked',state='attached')
   p.tap('#work [data-do=task][data-id=words]')
   p.tap('#allWords')
   p.wait_for_function("document.querySelectorAll('.vocab .heard').length===6")
   p.tap('[data-do=read]')
  record=p.evaluate("""bank=>{
   const current=()=>JSON.parse(localStorage.getItem('pet.morning.v1'));
   const session=current().session;
   const tap=op=>document.querySelector('[data-do='+op+']').click();
   for(const key of session.queue){
    const input=document.querySelector('#answer');input.value=bank[key];
    input.dispatchEvent(new Event('input',{bubbles:true}));
    document.querySelector('#answerForm button').click();
    if(!document.querySelector('#answer:disabled'))throw Error(key);
    document.querySelector('#answerForm button').click()
   }
   if(session.ids.length){
    const draft=document.querySelector('#draft');
    draft.value='I know how to use '+bank[session.ids[0]]+' in English.';
    draft.dispatchEvent(new Event('input',{bubbles:true}));tap('typed');
   }
   if(session.queue.length)tap('finish');
   const s=current();
   return [s.next,Object.keys(s.badges).length,Object.values(s.items).filter(v=>v.seen===6&&v.due===null).length];
  }""",bank)
  print(i+1,record)
  assert record[0]==min(total,i+1)
  if i==total-1:
   assert record[1]==total+4
   p.screenshot(path='completed-month.png')
 assert record==[total,total+4,total*6],record
 assert not errors,errors
 print('PASS all stories, all five review dates, all badges',record)
 b.close()
