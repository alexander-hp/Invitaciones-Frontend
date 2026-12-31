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
