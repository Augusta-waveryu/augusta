from learn_audio import instrument,listen
"""Test fresh, returning and shared-device readers with real storage and touch events."""
from playwright.sync_api import sync_playwright
from datetime import datetime,timezone
import sys

base=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8774').rstrip('/')
with sync_playwright() as pw:
    for name,w,h in [('webkit',820,1180),('chrome',1180,820)]:
        browser=pw.webkit.launch() if name=='webkit' else pw.chromium.launch(channel='chrome')
        page=browser.new_page(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,
            timezone_id='Asia/Taipei')
        page.clock.set_fixed_time(datetime(2026,12,22,1,tzinfo=timezone.utc))
        instrument(page)
        page.set_default_timeout(9000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:errors.append((r.url,r.status)) if r.status>=400 else None)
        def tap(selector):page.locator(selector).first.tap()
        def act(k):tap('[data-do='+k+']')
        def text(selector,phrase):
            found=page.locator(selector).first.inner_text()
            assert phrase in found,(selector,phrase,found)
        def shot(label):
            assert page.evaluate('document.body.scrollWidth<=innerWidth')
            page.screenshot(path=('live-' if base.startswith('https:') else '')+name+'-'+label+'.png')
        def register(nickname):
            page.fill('#nickname',nickname)
            tap('#signup button')
        def switch(nickname):
            tap('#reader')
            page.locator('.person').filter(has_text=nickname).tap()
            text('#readerName',nickname)
        def answer(en):
            page.fill('#answer',en)
            tap('#answerForm button')
        page.goto(base+'/pet/')
        page.wait_for_selector('#say')
        assert page.locator('.meaning:visible').count()==10
        text('.meaning','水族馆')
        shot('paired')
        act('word');text('blockquote .translation','水族馆');act('close')
        tap('#zhSwitch')
        assert page.locator('.meaning:visible').count()==0
        page.select_option('#speed','0.85')
        listen(page)
        act('read')
        answer('aquariom')
        text('#pendingReview','1')
        # Simulate an existing single-account record with an unfinished answer.
        page.reload();page.wait_for_selector('#answer')
        tap('#reader');register('Maple')
        text('#readerName','Maple')
        assert page.input_value('#answer')=='aquariom'
        tap('#reader');register(' MAPLE ');text('#accountError','已经有了')
        register('Robin')
        text('#readerName','Robin')
        text('h1','Missing Key')
        assert page.input_value('#speed')=='1'
        assert page.locator('.meaning:visible').count()==10
        tap('#reviews summary');tap('#errors');text('.notebook','还没有错题');act('home')
        act('read')
        answer('aquarium');tap('#answerForm button')
        answer('look after');text('#feedback','再试')
        tap('#reviews summary');tap('#errors');assert page.locator('code[aria-label="look after"]').count()==1
        assert 'aquariom' not in page.locator('.notebook').inner_text()
        act('retry');text('.cue','_____')
        answer('look for');tap('#answerForm button')
        text('.notebook','已订正 1')
        act('home')
        assert page.input_value('#answer')=='look after'
        tap('#reader');shot('readers')
        page.locator('.person').filter(has_text='Maple').tap()
        assert page.input_value('#answer')=='aquariom'
        tap('#reviews summary');tap('#errors');assert page.locator('code[aria-label=aquariom]').count()==1
        act('retry');answer('aq');text('#feedback','再试')
        answer('aquarium');text('#feedback','水族馆')
        tap('#answerForm button')
        text('.notebook','答错 2 次');text('.notebook','已订正 1')
        shot('book');act('home')
        for en in ('aquarium','look for','curious','octopus','find out','mystery'):
            answer(en);text('#feedback','答对了');tap('#answerForm button')
        page.fill('#draft','I found a key at the aquarium.')
        switch('Robin')
        assert page.input_value('#answer')=='look after'
        switch('Maple')
        assert 'a key' in page.input_value('#draft')
        act('typed');act('finish');text('h1','完成')
        page.reload();page.wait_for_selector('[data-do=archive]')
        text('#readerName','Maple');text('.exercise','a key')
        assert page.locator('#swim .swimmer').count()==0
        assert page.locator('#swim').is_hidden()
        assert page.locator('[data-do=room]').count()==1
        assert page.text_content('[data-do=room]')=='加入小组'
        act('archive')
        assert page.input_value('#speed')=='0.85'
        assert page.locator('.meaning:visible').count()==0
        page.clock.set_fixed_time(datetime(2026,12,23,1,tzinfo=timezone.utc))
        page.reload();page.wait_for_selector('#say')
        text('h1','Missing Key');act('home');text('h1','A Hat for Two');text('.readerDay','待复习 6')
        switch('Robin');act('expand');text('.taskLabel','今天没有到期复习');act('expand')
        assert page.input_value('#answer')=='look after'
        tap('#reader');tap('[data-mode]');register('Leaf')
        page.reload();page.wait_for_selector('#answer');text('#readerName','Leaf')
        tap('#reviews summary');tap('#errors');assert page.locator('code[aria-label="look after"]').count()==1
        assert not errors,errors
        print(name,'PASS bilingual, registration, duplicate, switching, separate drafts, mistakes, retry, review, rename, reload')
        browser.close()
