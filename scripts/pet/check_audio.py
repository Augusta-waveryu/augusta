"""Exercise real playback in touch viewports. Only fault injection uses routing."""
from playwright.sync_api import sync_playwright
import sys
from learn_audio import silent

url=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8774').rstrip('/')+'/pet/'
with sync_playwright() as pw:
    for name,w,h in [('webkit',820,1180),('chrome',1180,820)]:
        browser=pw.webkit.launch() if name=='webkit' else pw.chromium.launch(channel='chrome')
        page=browser.new_page(viewport=dict(width=w,height=h),is_mobile=True,has_touch=True)
        silent(page);page.set_default_timeout(14000)
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.add_init_script("""{
          const play = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function(){
            window.player=this;
            return play.call(this);
          };
        }""")
        def wait(js): page.wait_for_function(js)
        def act(label): page.locator('[data-do='+label+']').first.tap()
        def playing(path):
            wait("window.player && player.currentSrc.endsWith('"+path+"') && !player.paused && player.currentTime>.13")
            assert not page.evaluate('speechSynthesis.speaking')
        page.goto(url)
        act('play')
        playing('/audio/stories/01.mp3')
        assert page.evaluate('player.duration>30 && player.playbackRate===1')
        print(url,name,'duration',page.evaluate('player.duration'),flush=True)
        act('play')
        pos=page.evaluate('player.currentTime')
        page.wait_for_timeout(300)
        assert page.evaluate('player.paused && player.currentTime')==pos
        act('play')
        wait('player.currentTime > '+str(pos+.12))
        for rate in ['0.7','0.85','1']:
            page.select_option('#speed',rate)
            wait('player.playbackRate === '+rate)
        page.evaluate('player.currentTime=6')
        wait("document.querySelector('.sentence.active')?.textContent.startsWith('Last week')")
        act('restart')
        wait('!player.paused && player.currentTime<1 && player.currentTime>.05')
        page.evaluate('player.currentTime=player.duration-3')
        wait("document.querySelector('.sentence:last-child.active')?.getBoundingClientRect().bottom < innerHeight && document.querySelector('#say').getBoundingClientRect().top>=0")
        page.evaluate('player.currentTime=player.duration-.3')
        wait("document.getElementById('audioStatus').textContent.includes('读完了')")
        act('play')
        playing('/audio/stories/01.mp3')
        act('word')
        assert page.evaluate('player.paused')
        act('listen')
        playing('/audio/words/r4-8.mp3')
        act('example')
        playing('/audio/examples/01-01.mp3')
        act('close')
        wait('player.paused')
        assert not errors,errors
        print(name,'PASS story, pause/resume, rates, highlight, restart, end, word, example, close',flush=True)
        for path in ['**/pet/audio/index.json','**/pet/audio/stories/01.mp3']:
            page.route(path,lambda r:r.fulfill(status=404,body=''))
            page.reload()
            act('play')
            wait("document.getElementById('audioStatus').textContent.includes('设备语音') && speechSynthesis.speaking")
            act('play')
            wait('!speechSynthesis.speaking')
            act('play')
            wait('speechSynthesis.speaking')
            act('word')
            if path.endswith('.json'):
                act('listen')
                wait("document.getElementById('wordAudio').textContent.includes('设备语音') && speechSynthesis.speaking")
            act('close')
            wait('!speechSynthesis.speaking')
            page.unroute(path)
            print(name,'PASS simulated speech fallback',path,flush=True)
        assert not errors,errors
        browser.close()
