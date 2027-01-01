// Run with node deploy/test-eleganza-preview.cjs <Angular build folder>.
// All browser requests are handled locally, with a synthetic invitation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(process.argv[2] || 'dist/invitaciones-frontend-angular');
const origin = 'http://127.0.0.1:4280';
const id = 'a'.repeat(24);
const preview = '/new/invitations/' + id + '/preview?preview=true&mode=template&device=desktop';
const invitation = {
  _id: id, slug: 'eleganza-qa', accessMode: 'open', status: 'published',
  content: { template: 'boda-eleganza', headline: 'Prueba Eleganza' },
  event: { _id: 'b'.repeat(24), type: 'boda', title: 'Boda', date: '2029-01-11' },
  rsvpSettings: {}
};
// Apply the global desktop rules before measuring the simulated phone or tablet.
const shell = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('media="print" onload="this.media=\'all\'"', 'media="all"');
const mime = { '.js':'text/javascript', '.css':'text/css', '.png':'image/png',
  '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.mp4':'video/mp4' };
async function run() {
  const puppeteer = await import('puppeteer-core');
  const browser = await puppeteer.launch({ headless:true,
    executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    await page.setBypassServiceWorker(true);
    await page.evaluateOnNewDocument(() => localStorage.setItem('invitaciones_token','preview-qa'));
    await page.setRequestInterception(true);
    page.on('request', req => {
      const u = new URL(req.url());
      if (u.origin !== origin) return req.abort();
      if (u.pathname.startsWith('/api/')) {
        const body = u.pathname === '/api/auth/me' ? {user:{name:'QA',role:'organizer'}} :
          u.pathname.startsWith('/api/invitations/') ? {invitation} : {};
        return req.respond({contentType:'application/json', body:JSON.stringify(body)});
      }
      if (req.isNavigationRequest()) return req.respond({contentType:'text/html', body:shell});
      const file = path.join(root,u.pathname);
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return req.abort();
      return req.respond({contentType:mime[path.extname(file)] || 'application/octet-stream', body:fs.readFileSync(file)});
    });
    const overlay = '.eleganza-video-intro-overlay';
    // Resize the same draft so a stale toolbar height after rotation also fails.
    await page.setViewport({width:390, height:844, hasTouch:true});
    await page.goto(origin + preview.replace('device=desktop','device=mobile') + '&tab=plans&page=Textos', {waitUntil:'domcontentloaded'});
    await page.waitForSelector('.eleganza-skip-btn', {visible:true});
    async function checkControls(width, height) {
      await page.waitForFunction(() => {
        const bar = document.querySelector('.nw-draft-preview-bar');
        const hint = document.querySelector('.vel-mobile-tap-hint').getBoundingClientRect();
        const skip = document.querySelector('.eleganza-skip-btn');
        const r = skip.getBoundingClientRect();
        const fits = box => box.width > 0 && box.left >= 0 && box.right <= innerWidth &&
          box.top >= bar.getBoundingClientRect().bottom && box.bottom <= innerHeight;
        return fits(hint) && fits(r) && hint.bottom + 6 <= r.top &&
          skip.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)) &&
          bar.scrollWidth <= innerWidth;
      }, {timeout:4000}).catch(e => { throw new Error('Controles fuera del área visible en ' + width + 'x' + height + ': ' + e.message); });
    }
    for (const [width,height] of [[390,844],[320,568],[360,740],[430,932],[844,390],[768,1024]]) {
      await page.setViewport({width, height, hasTouch:true});
      if (width === 768) await page.click('.nw-device-btn[aria-label="Tablet"]');
      await checkControls(width,height);
      const toggle = '.nw-preview-btn-toggle';
      await page.click(toggle);
      await page.waitForSelector(toggle + '[aria-expanded="false"]');
      await checkControls(width,height);
      await page.click(toggle);
      await page.waitForSelector(toggle + '[aria-expanded="true"]');
      await checkControls(width,height);
      console.log('PASS preview controls',width,height);
    }
    await page.tap('.eleganza-skip-btn');
    await page.waitForSelector(overlay, {hidden:true});
    for (const [device, width] of [['Celular',1360],['Tablet',1360],['Web',1360],['public',390],['public',768],['public',1360]]) {
      await page.setViewport({width, height:1100, hasTouch:true});
      await page.goto(origin + (device === 'public' ? '/i/eleganza-qa' : preview), {waitUntil:'domcontentloaded'});
      await page.waitForSelector(overlay, {visible:true});
      if (device !== 'public') {
        await page.click('.nw-device-btn[aria-label="' + device + '"]');
        await page.waitForSelector('.nw-device-btn.active[aria-label="' + device + '"]');
      }
      const desktop = device === 'Web' || (device === 'public' && width > 768);
      const surface = desktop ? '.vel-doors-eleganza' : '.eleganza-intro-video-container';
      await page.waitForSelector(surface, {visible:true});
      const isTopLayer = () => page.$eval(surface, el => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
      });
      assert(await isTopLayer(), device + ': another layer covers the intro');
      if (desktop) {
        await page.click('.vel-doors-eleganza .vel-door-seal');
        await page.waitForSelector(overlay + '.desktop-opening');
      } else {
        await page.tap(surface);
        await page.waitForFunction(() => {
          const v = document.getElementById('eleganza-intro-video');
          return v && !v.paused && v.currentTime > 0.1 && getComputedStyle(v.parentElement).opacity === '1';
        });
        assert(await isTopLayer(), device + ': playing behind another layer');
        const duration = await page.$eval('#eleganza-intro-video', v => v.duration);
        assert(Number.isFinite(duration) && duration > 0);
        console.log('Visible playback', device, width, duration);
      }
      await page.waitForSelector(overlay, {hidden:true, timeout:30000});
      console.log('PASS Eleganza', device, width);
    }
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
