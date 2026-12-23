const {spawn}=require('node:child_process');
const chrome=require('/tmp/qa/node_modules/@sparticuz/chromium');
const pw=require('/tmp/qa/node_modules/playwright-core');
const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3822'],{stdio:'inherit'});
let browser;
(async()=>{
process.env.AWS_EXECUTION_ENV='AWS_Lambda_nodejs20.x';
process.env.LD_LIBRARY_PATH='/tmp/al2023/lib:'+(process.env.LD_LIBRARY_PATH||'');
browser=await pw.chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args,headless:true});
const p=await browser.newPage();p.setDefaultTimeout(10000);
await p.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:3822/')?r.continue():r.abort());
p.on('pageerror',e=>console.log('QAerror',e.message.slice(0,80)));
for(const width of [375,1280,320])for(const route of ['/','/login','/signup','/privacy','/terms','/start-free','/auth/callback','/my-profile']){
await p.setViewportSize({width,height:812});
const resp=await p.goto('http://127.0.0.1:3822'+route,{waitUntil:'load'});
await p.waitForTimeout(700);
const data=await p.evaluate(()=>({finalPath:location.pathname,overflow:document.documentElement.scrollWidth-innerWidth,h1:document.querySelectorAll('h1').length,ms:Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd),bytes:performance.getEntriesByType('resource').reduce((s,e)=>s+e.transferSize,0),links:[...document.links].filter(x=>x.href.includes('privacy')||x.href.includes('terms')).map(x=>x.pathname),clipped:[...document.querySelectorAll('a,button,input,h1,h2')].filter(x=>x.getBoundingClientRect().right>innerWidth+2&&getComputedStyle(x).visibility==='visible').map(x=>x.innerText.slice(0,22)).slice(0,5)}));
await p.addScriptTag({path:'/tmp/qa/node_modules/axe-core/axe.min.js'});
const violations=await p.evaluate(async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(x=>[x.id,x.nodes.length,x.nodes.slice(0,2).map(n=>[n.target,n.failureSummary.slice(0,160)])]));
console.log('QACHECK',JSON.stringify([width,route,resp.status(),data,violations]));
}
})().catch(e=>{console.log('QAexception',e.message.slice(-1200));process.exitCode=1}).finally(async()=>{if(browser)await browser.close();server.kill()});