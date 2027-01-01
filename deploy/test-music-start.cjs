// Run against an optimized build. No network, stream or external music is needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || 'dist/invitaciones-frontend-angular');
const origin = 'http://127.0.0.1:4294';
const shell = fs.readFileSync(path.join(root,'index.html'),'utf8')
  .replace('media="print" onload="this.media=\'all\'"', 'media="all"');
const id = 'b'.repeat(24);
const base = {
  _id:id,slug:'qa-cards',accessMode:'open',status:'published',
  event:{_id:'a'.repeat(24),type:'boda',title:'QA',date:'2029-04-11'}, rsvpSettings:{},
  content:{template:'boda-cards-lateral',headline:'Boda de prueba',storyBody:'Historia local',
    musicUrl:'/qa/general.wav',sectionMusic:{story:'/qa/story.wav'},sectionSettings:{backgroundMusic:true}}
};
async function run() {
  const puppeteer = await import('puppeteer-core');
  const browser = await puppeteer.launch({headless:true,
    executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try {
    const page = await browser.newPage();
    const button = '.bcl-audio-btn';
    let invitation, requests;
    await page.setBypassServiceWorker(true);
    await page.setRequestInterception(true);
    page.on('request', req => {
      const u = new URL(req.url());
      if (u.origin !== origin) return req.abort();
      if (u.pathname.startsWith('/api/')) {
        if (u.pathname.endsWith('/dedications')) requests++;
        const data = u.pathname.endsWith('/dedications') ? {dedications:[]} :
          u.pathname === '/api/auth/me' ? {user:{name:'QA',role:'organizer'}} :
          u.pathname.includes('/invitations/') ? {invitation} : {};
        return req.respond({contentType:'application/json',body:JSON.stringify(data)});
      }
      if (req.isNavigationRequest()) return req.respond({contentType:'text/html',body:shell});
      const file = path.join(root,u.pathname);
      const mime = {'.js':'text/javascript','.css':'text/css'}[path.extname(file)];
      if (!mime || !file.startsWith(root + path.sep) || !fs.existsSync(file)) return req.abort();
      return req.respond({contentType:mime,body:fs.readFileSync(file)});
    });
    await page.evaluateOnNewDocument(() => {
      const params = new URLSearchParams(location.search);
      if (params.has('preview')) localStorage.setItem('invitaciones_token','qa');
      window.testAudio = {blocked:params.has('blocked'),calls:0,active:false,count:0};
      const log = window.testAudio;
      window.Audio = class {
        constructor(src) { log.count++; this.src = src; this.readyState = 1; }
        load() {}
        pause() { log.active=false; }
        play() {
          log.calls++;
          if (log.blocked) return Promise.reject(new DOMException('Autoplay','NotAllowedError'));
          log.active=true; log.track=this.src;
          return Promise.resolve();
        }
      };
    });
    const wait = ms => new Promise(resolve=>setTimeout(resolve,ms));
    const state = () => page.evaluate(()=>({...window.testAudio,
      playing:document.querySelector('.bcl-audio-btn')?.classList.contains('playing')}));
    const open = async (mode,qs='',draft=false)=>{
      requests=0;
      invitation=structuredClone(base);
      invitation.content.musicSettings={playbackMode:mode,sectionChangeMode:'automatic'};
      if (draft) invitation.status='draft';
      await page.goto(origin+(draft?'/new/invitations/'+id+'/preview?preview=true':'/new/i/qa-cards?'+qs),{waitUntil:'domcontentloaded'});
      await page.waitForSelector('.bcl-title-hero',{timeout:6500});
      await wait(500);
    };
    for (const width of [390,1360]) {
      await page.setViewport({width,height:844,hasTouch:true});
      await open('first_interaction','',true);
      assert.equal(requests,0,'draft queried public dedications');
      assert.equal((await state()).count,0,'draft initialized audio');

      await open('first_interaction','blocked');
      assert.equal(requests,1,'expected public dedications');
      assert.equal((await state()).active,false);
      await page.tap('.bcl-title-hero');
      await wait(200);
      assert.equal((await state()).active,false,'first tap is still blocked');
      await page.evaluate(()=>{window.testAudio.blocked=false});
      await page.tap('.bcl-title-hero');
      await page.waitForSelector(button+'.playing',{timeout:3500});
      const started = await state();
      assert(started.active && started.playing && started.count===1);
      await page.tap(button);
      await page.tap('.bcl-title-hero');
      await wait(300);
      assert.equal((await state()).active,false,'a pause must survive unrelated taps');
      assert.equal((await state()).calls,started.calls);

      await open('manual');
      await page.tap('.bcl-title-hero');
      await wait(150);
      assert.equal((await state()).calls,0,'manual track started on a generic tap');
      await page.tap(button);
      await page.waitForSelector(button+'.playing',{timeout:3500});
      assert.equal((await state()).calls,1);
      await page.tap(button);
      await wait(150);
      assert.equal((await state()).active,false);

      await open('after_access');
      assert.equal((await state()).active,true,'open invitation needs no login');
      assert.equal((await state()).count,1);
      console.log('PASS Cards',width,'draft, public dedications, blocked start, retry, pause, manual and open access');
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
