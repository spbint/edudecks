import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
assert.equal(process.env.VERCEL_ENV,'preview');
const targets=[["US-CT-PA26-37-P22","https://prdext2.cga.ct.gov/2026/ACT/PA/PDF/2026PA-00037-R00HB-05468-PA.PDF"],["US-HI-ASSURANCE-KB","https://hawaiipublicschools.org/wp-content/uploads/FAQ-DOE-02-2026.pdf"],["US-WI-DPI-FAQ-P22","https://dpi.wi.gov/media/27643/download?inline"],["WV-copy","https://code.wvlegislature.gov/pdf/18-8-1/"],["WV-repeat","https://code.wvlegislature.gov/pdf/18-8-1/"]];
const parse=`import sys,io,zipfile,hashlib,re,json
from xml.etree import ElementTree
b=sys.stdin.buffer.read()
if b.startswith(b'%PDF-'):
 import pypdf
 r=pypdf.PdfReader(io.BytesIO(b))
 pages=[p.extract_text() for p in r.pages]
else:
 z=zipfile.ZipFile(io.BytesIO(b))
 assert z.getinfo('word/document.xml').file_size<8000000
 pages=[' '.join(ElementTree.fromstring(z.read('word/document.xml')).itertext())]
s=' '.join(' '.join(pages).lower().split())
print(json.dumps([len(pages),len(s),hashlib.sha256(b).hexdigest(),hashlib.sha256(s.encode()).hexdigest(),[i for i in ['4140','principal','transfer','private educational','pi-1206','homer','26-37','instruction','assessment','county','notice'] if i in s], [i+1 for i,p in enumerate(pages) if 'new school' in p.lower() or 'moving' in p.lower()]]))`;
for(const [id,url] of targets){try{
let r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(13000)});assert.equal(r.status,200);
let b=Buffer.from(await r.arrayBuffer());assert(b.length<3000000);
let t=spawnSync('python3',['-c',parse],{input:b,env:{PATH:process.env.PATH,PYTHONPATH:'/tmp/checkpdf'},timeout:18000});
console.log('TEXTVERIFY',id,t.stdout?.toString().trim()||t.stderr?.toString().trim().split('\n').pop()?.slice(0,80)||t.error?.code);
}catch(e){console.log('TEXTVERIFY',id,e.name)}}