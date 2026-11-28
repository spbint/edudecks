const {execFileSync}=require('child_process');const fs=require('fs');
const git=(...x)=>execFileSync('git',x,{encoding:'utf8',maxBuffer:30*1024*1024}).trim();
const refs=git('for-each-ref','--format=%(refname:short)|%(objectname)','refs/heads','refs/remotes/origin').split('\n');
const out=[];for(const row of refs){const [ref,head]=row.split('|');if(ref==='main'||ref==='origin/HEAD'||ref==='origin/main')continue;
 const ancestry=Number(git('rev-list','--count',`HEAD..${ref}`));let unique=[];
 if(ancestry){let s=git('cherry','HEAD',ref);unique=s.split('\n').filter(x=>x.startsWith('+ ')).map(x=>x.slice(2));}
 out.push({ref,head,ancestry,patchUnique:unique.length,commits:unique});}
fs.writeFileSync('integration-audit/branches.json',JSON.stringify(out,null,2));
console.log(JSON.stringify(out.filter(r=>r.patchUnique).map(({ref,ancestry,patchUnique})=>({ref,ancestry,patchUnique})),null,2));
