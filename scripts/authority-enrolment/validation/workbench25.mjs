import packaged from '@sparticuz/chromium';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
const b=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args});
try{
 const p=await b.newPage({acceptDownloads:true}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(process.argv[2]).href);
 for(const width of [390,1440]){
  await p.setViewportSize({width,height:820});
  for(const [mode,n] of Object.entries({issue:18,law:3,change:2,pairs:3,all:123})){
   await p.selectOption('#filter',mode);
   assert.equal(await p.locator('nav button').count(),n);
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  }
 }
 await p.selectOption('#filter','law');
 await p.selectOption('#region','US-WI');
 await p.fill('#url','javascript:location.reload()');await p.click('#save');
 assert.match(await p.innerText('#state'),/valid HTTPS/);
 await p.fill('#url','https://docs.legis.wisconsin.gov/statutes/statutes/118.pdf');
 await p.fill('#text','Provisional <b>text</b>');
 await p.selectOption('#region','US-NY');await p.selectOption('#region','US-WI');
 assert.equal(await p.inputValue('#text'),'Provisional <b>text</b>');
 await p.click('#export');assert.match(await p.innerText('#msg'),/Save or discard/);
 await p.click('#save');
 await p.fill('#text','Second revision');await p.click('#save');await p.click('#back');
 assert.equal(await p.inputValue('#text'),'Provisional <b>text</b>');
 const wait=p.waitForEvent('download');await p.click('#export');const file=await (await wait).path();
 const data=JSON.parse(readFileSync(file,'utf8'));assert.equal(data.records.length,1);
 await p.reload();await p.setInputFiles('#file',file);await p.waitForSelector('#filter option[value=draft]:checked',{state:'attached',timeout:2500});
 assert.equal(await p.inputValue('#text'),'Provisional <b>text</b>');
 await p.setInputFiles('#file',file);await p.waitForFunction(()=>document.querySelector('#msg').textContent.includes('refused'));
 await p.reload();data.records[0].version=999;
 await p.setInputFiles('#file',{name:'wrong.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 await p.waitForFunction(()=>document.querySelector('#msg').textContent.includes('refused'));
 assert.deepEqual(errors,[]);console.log('PASS phone and desktop queues, filtering, URL rejection, undo, export, import, conflict and stale version');
}finally{await b.close()}
