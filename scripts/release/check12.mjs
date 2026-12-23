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
log('done');