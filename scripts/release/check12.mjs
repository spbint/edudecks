import assert from 'node:assert/strict';
assert.equal(process.env.VERCEL_ENV,'preview');
const log=(...x)=>console.log('VERIFY12',...x);
const home='https://www.mylearna.com';
const get=url=>fetch(url,{redirect:'manual',signal:AbortSignal.timeout(12000)});
for(const url of ['https://mylearna.com/','https://mylearna.com/login?next=%2Fmy-profile','http://mylearna.com/']){
 try{let current=url;const chain=[];
 for(let i=0;i<4;i++){const r=await get(current);chain.push([current,r.status]);const to=r.headers.get('location');if(!to){const body=await r.text();log('redirect',JSON.stringify(chain),body.includes('MyLearna'));break}await r.body?.cancel();current=new URL(to,current).href;if(!current.startsWith(home+'/')&&!current.startsWith('https://mylearna.com/')){log('unexpected target');break}}
 }catch(e){log('redirect error',url,e.cause?.code||e.name)}
}
const xml=await(await get(home+'/sitemap.xml')).text();
const paths=Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g),m=>new URL(m[1]));
assert(paths.every(u=>u.origin===home)&&paths.length>0&&paths.length<180);
const queue=[...new Set([...paths.map(u=>u.pathname),'/login','/signup','/demo?view=capture','/demo?view=portfolio','/learning-preview?studio=week'])];
log('index',paths.length,new Set(paths.map(u=>u.pathname)).size,paths.filter(u=>/^\/(api\/|my-|signup|login|start-free)/.test(u.pathname)).length);
const bad=[],times=[];
async function worker(){while(queue.length){const p=queue.shift();try{const t=Date.now(),r=await get(home+p),html=await r.text();times.push(Date.now()-t);if(r.status!==200||!html.includes('<title>')||html.includes('NEXT_HTTP_ERROR_FALLBACK;404'))bad.push([p,r.status]);if(['/','/login','/signup','/pricing'].includes(p))log('public',p,r.status,html.includes('January 2027'),html.includes('New Registrations Paused'))}catch(e){bad.push([p,e.name])}await new Promise(r=>setTimeout(r,260))}}
await Promise.all([worker(),worker(),worker()]);times.sort((a,b)=>a-b);log('summary',times.length,bad.length,JSON.stringify(bad.slice(0,8)),times[Math.floor(times.length*.95)]);