const fs=require('fs'),cp=require('child_process');const git=(...a)=>cp.execFileSync('git',a,{encoding:'utf8',maxBuffer:30*1024*1024});
const rows=JSON.parse(fs.readFileSync('integration-audit/tree-comparison.json','utf8'));
let result=[];for(const r of rows.filter(x=>x.ancestry&&x.ref.startsWith('origin/codex/'))){
 let patch=git('diff','--no-renames','--unified=0',r.base,r.head), file='', add=new Map();
 for(const line of patch.split('\n')){if(line.startsWith('+++ b/')){file=line.slice(6);continue}if(line.startsWith('+')&&!line.startsWith('+++')){let s=line.slice(1).trim();if(s.length>=12&&!/^[{}\[\]();,]+$/.test(s)){if(!add.has(file))add.set(file,new Set());add.get(file).add(s)}}}
 let details=[];for(const [path,lines] of add){let current='';try{current=git('show',`HEAD:${path}`)}catch{}let found=[...lines].filter(x=>current.includes(x));details.push({path,total:lines.size,found:found.length,missing:[...lines].filter(x=>!current.includes(x))});}
 result.push({ref:r.ref,head:r.head,details});}
fs.writeFileSync('integration-audit/legacy-line-evidence.json',JSON.stringify(result,null,2));
for(const r of result){let t=r.details.reduce((a,x)=>a+x.total,0), f=r.details.reduce((a,x)=>a+x.found,0);console.log(r.ref,`${f}/${t}`)}
