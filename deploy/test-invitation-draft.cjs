// Production build served locally. No real account, external requests or MongoDB.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
// Puppeteer ships as an ES module.
const root = path.resolve(process.argv[2] || 'dist/editor-save-qa');
const shell = fs.readFileSync(path.join(root, 'index.html'));
const mime = { '.js':'application/javascript', '.css':'text/css', '.html':'text/html', '.svg':'image/svg+xml', '.json':'application/json' };
const id = 'a'.repeat(24);
const event = { _id:'b'.repeat(24), title:'QA offline', type:'otro', date:'2028-12-20', time:'12:30', externalContent:{} };
const draft = { _id:id, slug:'qa-editor', owner:'ownerQA', event, updatedAt:'2026-06-01T12:45:44.031Z',
  status:'draft', accessMode:'open', content:{headline:'QA offline', subheadline:'Texto del servidor',storyTitle:'Título independiente', template:'template-cumpleanos', message:'Hola',storyBody:'Hola',digitalEnvelope:{account:'12345678901234567899'},customCss:'.x'.repeat(7300)},rsvpSettings:{} };
const revisions = [], chunks = [];
let status = 403, holdNext = false, releaseSave;
const server = http.createServer((req,res) => {
  const u = new URL(req.url,'http://localhost');
  const api = (s, status = 200) => {
    res.writeHead(status, {'Content-Type':'application/json'});
    res.end(JSON.stringify(s));
  };
  if (u.pathname === '/assets/runtime-config.js') return res.end('');
  if (u.pathname === '/api/auth/me') return api({user:{_id:'local',name:'Local QA',role:'admin',email:'qa@example.test'}});
  if (u.pathname === '/api/invitations') return api({invitations:[draft]});
  if (u.pathname === '/api/invitations/'+id+'/preview') return api({invitation:draft});
  if (u.pathname === '/api/events/'+event._id) return api({event});
  if (u.pathname === '/api/templates') return api({templates:[]});
  if (u.pathname === '/api/plans') return api({plans:[]});
  if (u.pathname.endsWith('/guests')) return api({guests:[]});
  if (u.pathname.includes('/draft')) {
    let raw='';req.setEncoding('utf8');
    req.on('data',s=>raw+=s);
    req.on('end',()=>{
      if (Buffer.byteLength(raw)>8192) return api({},413);
      const part = JSON.parse(raw);
      if (status !== 200) { revisions.push(part); return api({message:status===409?'Otra sesión guardó cambios.':'Bloqueado'},status); }
      if (u.pathname.endsWith('/parts')) { chunks[part.index]=part.data;return api({},204); }
      const delta=u.pathname.endsWith('/complete')?JSON.parse(chunks.join('')):part;
      revisions.push(delta);
      if (delta.revision!==draft.updatedAt) return api({},409);
      Object.assign(draft.content,delta.content);
      draft.updatedAt = new Date(Date.parse(draft.updatedAt)+1000).toISOString();
      if (holdNext) {
        holdNext = false;
        const ack = JSON.stringify(draft);
        releaseSave = () => api({invitation:JSON.parse(ack)});
        return;
      }
      return api({invitation:draft});
    });
    return;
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
    await page.goto(origin+'/new/login');
    await page.evaluate(()=>localStorage.setItem('invitaciones_token','local-admin-fixture'));
    const url=origin+'/new/invitations/'+id+'/editor?tab=content';
    await page.goto(url);
    const findInput=async()=> {
      await page.waitForSelector('.inv-editor-save-actions button:not([disabled])');
      return page.evaluateHandle(()=>Array.from(document.querySelectorAll('main input, main textarea')).find(el=>el.value==='QA offline' && el.offsetWidth && !el.disabled));
    };
    const edit=async(handle, value)=>{
      assert(handle.asElement(),'No está el título: '+(await page.evaluate(()=>Array.from(document.querySelectorAll('main input, main textarea')).slice(0,9).map(e=>[e.placeholder,e.value.slice(0,28)]))));
      await handle.asElement().click({clickCount:3});
      await page.keyboard.press('Backspace');
      await handle.asElement().evaluate((el, text) => {
        el.value = text;
        el.dispatchEvent(new Event('input', { bubbles:true }));
      }, value);
    };
    await edit(await findInput(),'Local 🎉');
    await page.waitForFunction(()=>document.querySelector('.inv-editor-autosave.is-error') && document.querySelector('.nw-draft-alert')).catch(async err=>{
      throw Error(err.message+' '+JSON.stringify([revisions.length,await page.evaluate(()=>[document.querySelector('.inv-editor-autosave')?.textContent,document.querySelector('.nw-draft-alert')?.textContent.slice(0,145),document.querySelector('.nw-toast')?.textContent.slice(0,115)])]));
    });
    assert.equal(revisions.length,1);
    assert.deepEqual(revisions[0].content,{headline:'Local 🎉'});
    assert(!revisions[0].content.customCss);
    const backup=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('velisse:editor:v1:')).map(k=>{
      const stored=JSON.parse(localStorage.getItem(k));
      if (stored.payload.content.customCss || JSON.stringify(stored).includes('12345678901234567899')) throw Error('Unchanged data persisted');
      return stored.payload.content.headline;
    }));
    assert.deepEqual(await backup(),['Local 🎉']);
    console.log('PASS 403, local copy and small change on a >8 KB draft');
    await page.reload();
    await page.waitForSelector('.nw-draft-alert');
    assert.equal(revisions.length,1);
    status=200;
    const button=await page.waitForSelector('.nw-draft-alert button');
    await button.click();
    await page.waitForSelector('.inv-editor-autosave.is-saved');
    assert.equal(draft.content.headline,'Local 🎉');
    assert.deepEqual(await backup(),[]);
    console.log('PASS local recovery after reload; only acknowledged saves clear local state');
    const next=await page.evaluateHandle(()=>Array.from(document.querySelectorAll('main input')).find(el=>el.value==='Local 🎉'));
    const long='🎉 á "'.repeat(1800);
    await edit(next,long);
    await page.waitForFunction(()=>document.querySelector('.inv-editor-autosave.is-saved') && !Object.keys(localStorage).some(k=>k.startsWith('velisse:editor:v1:')));
    assert.equal(draft.content.headline,long);
    assert(chunks.length>1);
    console.log('PASS multipart UTF-8, each body <=8192 bytes; revision advanced');
    status=409;
    await edit(next,'No perder');
    await page.waitForFunction(()=>document.body.innerText.includes('Otra sesión') || document.body.innerText.includes('otra sesión'));
    assert.deepEqual(await backup(),['No perder']);
    assert.equal(draft.content.headline,long);
    assert.equal(errors.length,0,errors.join(';').slice(0,180));
    console.log('PASS conflict preserves new edits');
    await page.reload();
    await page.waitForSelector('.nw-draft-alert');
    assert.equal(await page.evaluate(()=>document.querySelector('.nw-draft-alert').innerText.includes('Recuperar cambios')),true);
    status=200;
    await page.click('.nw-draft-alert button');
    await page.waitForSelector('.inv-editor-autosave.is-saved');
    assert.equal(draft.content.headline,'No perder');
    const field = await page.evaluateHandle(()=>Array.from(document.querySelectorAll('main input')).find(el=>el.value==='No perder'));
    holdNext = true;
    await edit(field,'En tránsito');
    await page.waitForSelector('.inv-editor-autosave.is-saving');
    for (let i=0; !releaseSave && i<100; i++) await new Promise(resolve=>setTimeout(resolve,30));
    assert(releaseSave);
    await edit(field,'Más nuevo');
    releaseSave();
    await page.waitForFunction(()=>document.querySelector('.inv-editor-autosave.is-saved') && !Object.keys(localStorage).some(k=>k.startsWith('velisse:editor:v1:')));
    assert.equal(draft.content.headline,'Más nuevo');
    console.log('PASS subsequent edits survive slower save acknowledgement');
    assert.deepEqual(await backup(),[]);
    const subtitle = await page.evaluateHandle(()=>Array.from(document.querySelectorAll('main textarea')).find(el=>el.value==='Texto del servidor'));
    await edit(subtitle,'Subtítulo independiente');
    await page.waitForFunction(()=>document.querySelector('.inv-editor-autosave.is-saved') && !Object.keys(localStorage).some(k=>k.startsWith('velisse:editor:v1:')));
    assert.equal(draft.content.subheadline,'Subtítulo independiente');
    await page.reload();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('main textarea')).some(el=>el.value==='Subtítulo independiente'));
    assert.equal(draft.content.storyTitle,'Título independiente');
    assert.equal(errors.length,0,errors.join(';').slice(0,180));
    console.log('PASS independent hero subtitle and story title across reload');
  } finally { await browser.close();server.close(); }
}
run().catch(e=>{console.error(e.message.slice(0,560));server.close();process.exitCode=1;});
