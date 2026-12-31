// Production build served locally. No real account, external requests or MongoDB.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
// Puppeteer ships as an ES module.
const root = path.resolve(process.argv[2] || 'dist/analytics-qa');
// Load the non-critical theme synchronously in the offline fixture so that
// measurements include the sidebar and global table styles on every run.
const shell = fs.readFileSync(path.join(root, 'index.html'),'utf8').replace('media="print" onload="this.media=\'all\'"','media="all"');
const mime = { '.js':'application/javascript', '.css':'text/css', '.html':'text/html', '.svg':'image/svg+xml', '.json':'application/json' };
const events = [];
let fail = false;
let loads = 0;
const probeFilters = [];
const server = http.createServer((req,res) => {
  const u = new URL(req.url,'http://localhost');
  const api = (s, status = 200) => {
    res.writeHead(status, {'Content-Type':'application/json'});
    res.end(JSON.stringify(s));
  };
  if (u.pathname === '/assets/runtime-config.js') return res.end('');
  if (u.pathname === '/api/auth/me') return api({user:{_id:'local',name:'Local QA',role:'admin',email:'qa@example.test'}});
  if (u.pathname === '/api/analytics/public-config') return api({config:{captureEnabled:true,trackAdminUsers:true}});
  if (u.pathname === '/api/analytics/ingest') {
    let body = ''; req.on('data', c=>body+=c); req.on('end',()=>{
      const {events:batch} = JSON.parse(body);
      events.push(...batch);
      api({accepted:batch.length},202);
    });
    return;
  }
  if (u.pathname === '/api/analytics/admin/dashboard') {
    loads++;
    probeFilters.push(u.searchParams.get('includeDiagnostics'));
    if (fail) return api({message:'Offline QA'},503);
    return api({generatedAt:new Date().toISOString(),sourceMode:'backend_db',range:'7d',
      includeDiagnostics:u.searchParams.get('includeDiagnostics')==='true',apiTotalCalls:0,
      config:{captureEnabled:true,captureApiHealthSample:true}, storageStats:{totalStoredEvents:120},
      kpis:{totalPageviews:12,activeUsers:3,totalSessions:6,avgApiLatencyMs:null,avgDwellSeconds:null,apiErrorRate:null,globalConversionRate:null}, dailyTrend:[],funnels:[],sections:[],exitRoutes:[],
      subTabsUsage:[],features:[],uxIncidents:[],formAbandonments:[],devices:[],rolesBreakdown:[],qaIssues:[],
      apiHealth:[],insights:[],recentLiveEvents:[{occurredAt:new Date().toISOString(),event:'pageview',routeLabel:'Ejemplo',
        route:'/new/'+ 'segmento'.repeat(18),userRole:'admin',deviceType:'desktop',browser:'Chrome',targetLabel:'Prueba'}],
      landingHeatmap:{visits:[{views:12,sessions:6}], depth:[{_id:25,count:3},{_id:90,count:1}],
        cells:['mobile','desktop','tablet'].map(width=>({zone:'hero',width,col:8,row:14,count:3}))}});
  }
  if (u.pathname.startsWith('/api/')) return api({});
  const file = path.join(root,u.pathname);
  if (u.pathname.startsWith('/assets/') || u.pathname.endsWith('.mp3') || u.pathname.endsWith('.mp4')) {
    res.writeHead(204); return res.end();
  }
  if (file.startsWith(root+path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    return fs.createReadStream(file).pipe(res);
  }
  res.setHeader('Content-Type','text/html');res.end(shell);
});

async function run() {
  const puppeteer = await import('puppeteer-core');
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:'+server.address().port;
  const browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true});
  try {
    const page = await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>console.error(e.message.slice(0,140)));
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.type()==='error' && /TypeError|NG0|ReferenceError/.test(msg.text()))errors.push(msg.text().slice(0,150))});
    await page.setRequestInterception(true);
    page.on('request',req=>req.url().startsWith(origin+'/') ? req.continue() : req.abort());
    page.setDefaultTimeout(12000);
    const landing=origin+'/new/landing?utm_source=qa';
    const admin=origin+'/new/admin/analytics';
    for (const [width, kind] of [[1366,'desktop'],[820,'tablet'],[390,'mobile']]) {
      await page.setViewport({width,height:840});
      await page.goto(landing,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('[data-landing-zone="hero"]');
      await page.click('[data-landing-zone="hero"] h1');
      await page.goto(admin,{waitUntil:'domcontentloaded'});
      await page.waitForSelector('input[type="password"]');
      const clicks = events.filter(e=>e.event==='landing_click' && e.width===kind);
      assert.equal(clicks.length,1,kind+' taps');
      assert.equal(clicks[0].zone,'hero');
      assert.deepEqual(Object.keys(clicks[0]).sort(),['col','deviceType','event','rawPath','route','row','width','zone']);
      assert.equal(events.filter(e=>e.event==='pageview' && e.route==='/').length,events.filter(e=>e.event==='landing_click').length);
      console.log('PASS one initial view, click, no text or identifiers:',kind);
    }
    await page.evaluate(()=>localStorage.setItem('invitaciones_token','local-admin-fixture'));
    await page.setViewport({width:1366,height:890});
    await page.goto(admin,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('.analytics-tabs');
    await page.waitForSelector('.analytics-section');
    assert.equal(probeFilters.at(-1),'false');
    const selector='.inline-diag-check input';
    assert.equal(await page.$eval(selector,el=>el.checked),false);
    assert(await page.evaluate(()=>document.body.innerText.includes('Sin datos') && !document.body.innerText.includes('Óptima')));
    await page.click(selector);
    await page.waitForSelector('.analytics-mode-banner strong');
    assert.equal(probeFilters.at(-1),'true');
    await page.click('.analytics-mode-banner button');
    await page.waitForSelector('.analytics-section');
    assert.equal(probeFilters.at(-1),'false');
    console.log('PASS QA opt-in with banner, no invented duration or latency');
    await page.click('.analytics-tabs button:nth-child(2)');
    await page.waitForSelector('.hm-overlay span',{visible:true});
    for (const position of [1,2,3]) {
      await page.click('.hm-controls [role=group] button:nth-child('+position+')');
      await page.waitForSelector('.hm-overlay span',{visible:true});
      await page.locator('.hm-zones button:nth-child(7)').click();
      await page.waitForFunction(()=>{
        const frame=document.querySelector('.hm-crop iframe'), rect=frame.getBoundingClientRect();
        const area=frame.contentDocument.querySelector('[data-landing-zone="plans"]').getBoundingClientRect();
        const pane=document.querySelector('.hm-crop').getBoundingClientRect();
        return Math.abs(rect.y+area.y*rect.width/frame.offsetWidth-pane.y)<3 && area.bottom<=frame.clientHeight+1 && pane.height>40;
      });
      await page.locator('.hm-zones button:nth-child(2)').click();
    }
    assert.equal(await page.$$eval('.hm-depth progress',els=>els.map(el=>el.value).join(',')),'100,25,25,25');
    assert.equal(await page.$$eval('.hm-totals strong',els=>els.map(el=>el.innerText).join(',')),'12,6,3');
    assert.equal(await page.$$eval('.hm-crop iframe',els=>els.length),1);
    await page.setViewport({width:390,height:844});
    await page.waitForFunction(()=>document.querySelector('.hm-crop')?.clientWidth>0);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2),'mobile overflow');
    console.log('PASS admin filters, visible reference, depth, desktop/tablet/mobile');
    // Check content as well as the root: the shell may mask a clipped child.
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('.nw-shell')).display==='grid');
    const widths = [320,390,600,768,1024,1025,1280,1536];
    const checkWidth = async (width,tab)=>{
      await page.setViewport({width,height:844});
      const problems = await page.evaluate(()=>{
        const main=document.querySelector('.analytics-main');
        const tabs=[...main.querySelectorAll('.analytics-tabs button')];
        const issues=[];
        if(tabs.length!==8 || tabs.some(b=>!b.offsetWidth || !b.offsetHeight)) issues.push('hidden tabs');
        if(innerWidth<=1024 && tabs[0].offsetWidth<main.clientWidth/3 && innerWidth<640) issues.push('too many columns');
        if(document.documentElement.scrollWidth>innerWidth+1) issues.push('page');
        for(const el of [main,...main.querySelectorAll('*')]){
          if(!el.clientWidth || el.closest('.hm-crop,thead,svg,iframe,select,input,progress')) continue;
          if(el.scrollWidth>el.clientWidth+2) issues.push([el.className||el.tagName,el.clientWidth,el.scrollWidth]);
        }
        for(const table of main.querySelectorAll('.nw-table')){
          const headers=[...table.querySelectorAll('th')];
          if(table.parentElement.clientWidth<900 && getComputedStyle(table.querySelector('tbody tr')).display!=='grid') issues.push('narrow table');
          for(const row of table.querySelectorAll('tbody tr')){
            if(row.cells.length!==headers.length || headers.some((h,i)=>h.textContent.trim()!==row.cells[i].dataset.label)) issues.push('incorrect column labels');
          }
        }
        return issues.slice(0,8);
      });
      assert.deepEqual(problems,[],width+'px / '+tab+' '+JSON.stringify(problems));
    };
    for(const width of widths) await checkWidth(width,'heatmap');
    await page.click('.analytics-tabs button:nth-child(7)');
    await page.waitForSelector('.nw-table tbody tr');
    for(const width of widths) await checkWidth(width,'long event route');
    await page.click('.analytics-source-switcher button:nth-child(2)');
    await page.waitForSelector('.analytics-mode-banner');
    const tabs=await page.$$eval('.analytics-tabs button',els=>els.map(el=>el.innerText));
    for(const [i,tab] of tabs.entries()){
      if(i===1) continue; // Real-only map exercised above.
      await page.click('.analytics-tabs button:nth-child('+(i+1)+')');
      await page.waitForSelector('.analytics-tabs button:nth-child('+(i+1)+').active');
      for(const width of widths) await checkWidth(width,tab);
    }
    await page.click('.analytics-source-switcher button:first-child');
    await page.waitForSelector('.segment-filter-bar');
    console.log('PASS all analytics tabs and report widths',widths);
    fail=true;
    await page.reload({waitUntil:'domcontentloaded'});
    await page.waitForSelector('[role=alert] button');
    assert.equal(await page.$('.hm-overlay'),null);
    assert.equal(await page.$('.analytics-mode-banner'),null);
    assert.equal(events.filter(e=>e.event==='pageview'&&e.route==='/').length,3,'Preview counted itself');
    assert(loads>=2);
    assert.deepEqual(errors,[]);
    console.log('PASS preview excluded and failed API does not display demo metrics');
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
