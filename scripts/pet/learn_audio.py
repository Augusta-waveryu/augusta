"""Play real files to their end. Accelerate only the long regression runs."""
def silent(page):
    """Mute before the first play and intercept OS speech only in Playwright."""
    page.add_init_script("""{
      const proto=HTMLMediaElement.prototype, play=proto.play;
      proto.play=function(){
        this.defaultMuted=true;this.muted=true;this.volume=0;
        if(!this.muted||this.volume!==0) throw Error("Cannot silence audio");
        return play.call(this);
      };
      const mock={speaking:false,getVoices:()=>[],
        speak(u){this.speaking=!!u.text},cancel(){this.speaking=false}};
      Object.defineProperty(window,'speechSynthesis',{value:mock,configurable:true});
    }""")

def instrument(page,fast=True):
    silent(page)
    page.add_init_script("""{
      const orig=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        window.track=this;
        if(FAST){this.defaultPlaybackRate=this.playbackRate=8}
        return orig.call(this)
      }
    }""".replace('FAST','true' if fast else 'false'))

def listen(page):
    page.locator('[data-do=play]').tap()
    page.wait_for_selector('.node[aria-current=step] .steps span:first-child.checked',state='attached',timeout=75000)
    page.locator('#work [data-do=task][data-id=words]').tap()
    page.locator('#allWords').tap()
    page.wait_for_function("document.querySelectorAll('.vocab .heard').length===6",timeout=40000)
