// Opens every page in one browser engine, with the same security rules as the live server.
// node test/site.mjs chromium|webkit|firefox
import {createServer} from 'node:http';import {readFile,readdir} from 'node:fs/promises';import {join,extname,normalize} from 'node:path';import * as pw from 'playwright';
const ROOT=process.env.SITE||join(import.meta.dirname,'..'),name=process.argv[2]||'chromium',bad=[],TYPE={'.html':'text/html;charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.woff2':'font/woff2','.pdf':'application/pdf','.xml':'text/xml','.txt':'text/plain'};
const csp=/Content-Security-Policy: (.+)/.exec(await readFile(join(ROOT,'_headers'),'utf8'))[1];
const srv=createServer(async(q,r)=>{let p=normalize(decodeURIComponent(new URL(q.url,'http://x').pathname));if(p.endsWith('/'))p+='index.html';try{const b=await readFile(join(ROOT,p));r.writeHead(200,{'content-type':TYPE[extname(p)]||'application/octet-stream','content-security-policy':csp,'x-content-type-options':'nosniff'});r.end(b)}catch{r.writeHead(404);r.end()}}).listen(0);
const B=`http://localhost:${srv.address().port}/`,pages=['','cv.html','404.html'];
for(const d of['work','sq','mk'])for(const f of await readdir(join(ROOT,d)))pages.push(d+'/'+f);
const br=await pw[name].launch(name==='chromium'?{args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}:{}),ctx=await br.newContext({viewport:{width:1280,height:800}}),g=await ctx.newPage();
g.on('pageerror',e=>bad.push('script: '+e.message));g.on('console',m=>{if(m.type()==='error')bad.push('console: '+m.text())});g.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))bad.push(r.status()+' '+r.url())});
const seen=new Set();
for(const p of pages){await g.goto(B+p);await g.waitForTimeout(300);
 const i=await g.evaluate(()=>({h1:document.querySelectorAll('h1').length,alt:[...document.images].filter(i=>!i.alt).length,empty:[...document.querySelectorAll('a,button')].filter(e=>e.checkVisibility()&&!e.textContent.trim()&&!e.ariaLabel).length,font:document.fonts.check('16px Geologica'),links:[...document.querySelectorAll('a')].map(a=>a.href)}));
 if(i.h1!==1||i.alt||i.empty||!i.font)bad.push(p+' '+JSON.stringify({...i,links:0}));i.links.filter(h=>h.startsWith(B)).forEach(h=>seen.add(h));
 for(const w of[1440,1024,820,390,320]){await g.setViewportSize({width:w,height:800});await g.waitForTimeout(60);const o=await g.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>0)bad.push(`${p} at ${w}px is ${o}px too wide`)}
 await g.setViewportSize({width:1280,height:800})}
for(const h of seen){const r=await ctx.request.get(h);if(!r.ok())bad.push('dead link '+h)}
for(const[l,t,lead]of[['sq','sq/sekunda.html','Studente'],['mk','mk/sekunda.html','Студентка'],['en','work/sekunda.html','Software']]){await g.goto(B+'?l='+l);await g.waitForTimeout(300);const r=await g.evaluate(()=>({h:document.querySelector('#sekunda a').getAttribute('href'),t:document.querySelector('[data-t=top]').textContent,l:document.documentElement.lang}));if(r.h!==t||!r.t.startsWith(lead)||r.l!==l)bad.push('language '+l+' '+JSON.stringify(r))}
await g.goto(B+'?l=en&for=Test');await g.waitForTimeout(800);const flat=await g.evaluate(()=>document.body.classList.contains('flat'));
if(flat){for(const s of['#pause','#yours','#forx','[data-t=live]'])if(await g.isVisible(s))bad.push(s+' shows without graphics')}else{if(!(await g.innerText('#forx')).includes('Test'))bad.push('no greeting');await g.click('#pause');if(!/Start/.test(await g.innerText('#pause')))bad.push('pause button');await g.fill('#nm','Skopje');await g.waitForTimeout(300)}
if(process.env.SHOTS){await g.goto(B);await g.waitForTimeout(2500);await g.screenshot({path:`${process.env.SHOTS}/${name}.png`,timeout:90000})}
console.log(name,pages.length,'pages',seen.size,'links','waves:',flat?'fallback, no graphics here':'running');console.log(bad.length?'PROBLEMS\n'+[...new Set(bad)].join('\n'):'all good');await br.close();srv.close();process.exit(bad.length?1:0);
