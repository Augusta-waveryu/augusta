"""Verify device-specific guidance and the steps before joining, without posting data."""
from playwright.sync_api import sync_playwright
from learn_audio import silent
import sys
url=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8775').rstrip('/')+'/pet/'
prefix='live-' if url.startswith('https') else ''
with sync_playwright() as pw:
 for engine in ['webkit','chrome']:
  b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(channel='chrome')
  for label,ua,installed,expect,w,h in [
   ('ipad','Mozilla/5.0 (iPad; CPU OS 17_1 like Mac OS X) AppleWebKit/605.1.15 Version/17.1 Mobile/15E148 Safari/604.1',False,True,820,1180),
   ('standalone','Mozilla/5.0 (iPad) Version/17.1 Safari/604.1',True,False,1180,820),
   ('chrome-ios','Mozilla/5.0 (iPad) AppleWebKit/605.1.15 CriOS/122 Mobile/15E148 Safari/604.1',False,False,740,560),
   ('desktop',None,False,False,1280,850)]:
   p=b.new_page(user_agent=ua,viewport={'width':w,'height':h},is_mobile=bool(ua),has_touch=bool(ua))
   silent(p)
   if installed:p.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})")
   p.goto(url)
   p.wait_for_selector('#say')
   assert p.locator('#installHint').is_visible()==expect
   assert p.locator('#sharedHint').is_hidden() and p.locator('#syncHint').is_hidden()
   assert p.locator('[data-do=room]').count()==1 and p.locator('#swim').is_hidden()
   if not ua:
    p.close()
    continue
   p.tap('#motivation summary');p.tap('#collection')
   assert p.locator('.postcard').is_hidden()
   p.tap('[data-do=closeWall]')
   p.tap('#motivation summary');p.tap('[data-do=room]')
   assert p.locator('#joinRoom [name=name]').count()==1
   assert '管理链接' not in p.inner_text('#contest')
   p.locator('[name=icon]').last.tap()
   assert p.inner_text('#chosenAvatar')=='芝麻虎'
   if label=='chrome-ios':assert p.locator('.portraitGrid').evaluate('(el)=>el.scrollTop>0')
   p.tap('[data-race=back]')
   p.tap('#reader');p.fill('#nickname','小熊 Mia');p.tap('#signup button');p.tap('#motivation summary');p.tap('[data-do=room]')
   assert p.inner_text('#joinName')=='小熊 Mia' and not p.locator('#joinRoom [name=name]').count()
   for i in range(24) if label=='ipad' else [2,11,23]:
    option=p.locator('[name=icon]').nth(i)
    option.tap()
    assert option.is_checked() and p.inner_text('#chosenAvatar')==option.get_attribute('aria-label')
   if label=='ipad':
    p.locator('[name=icon]').nth(6).tap()
    p.screenshot(path=prefix+engine+'-portraits.png')
   p.tap('[data-race=rename]');p.fill('#nickname','晴天');p.tap('#signup button');p.tap('#motivation summary');p.tap('[data-do=room]')
   assert p.inner_text('#joinName')=='晴天'
   p.close()
  print(engine,'PASS install hint only for iPad Safari browser, 24 touch choices, scrolling, nickname edit/reuse, one entry')
  b.close()
