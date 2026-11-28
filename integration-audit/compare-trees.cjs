const {execFileSync}=require('child_process');const fs=require('fs');
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:32*1024*1024}).trim();
const old=JSON.parse(fs.readFileSync('integration-audit/branches.json','utf8'));
const cache=new Map();function tree(ref){if(cache.has(ref))return cache.get(ref);let m=new Map();let s=git('ls-tree','-r','--full-tree',ref);for(const row of s.split('\n')){let x=row.match(/^\d+ \w+ ([0-9a-f]+)\t(.+)$/);if(x)m.set(x[2],x[1])}cache.set(ref,m);return m}
const main=tree('HEAD'), result=[];
for(const item of old){
 let base; try {base=item.ancestry?git('merge-base','HEAD',item.ref):git('rev-parse',`${item.head}^1`)} catch {result.push({...item,treeComparison:'root commit needs review'});continue;}
 const b=tree(base), h=tree(item.head), paths=new Set([...b.keys(),...h.keys()]), groups={sameCurrent:[],candidate:[],changedBoth:[]};
 for(const p of paths){let x=b.get(p)||null,y=h.get(p)||null,z=main.get(p)||null;if(x===y)continue;if(y===z)groups.sameCurrent.push(p);else if(x===z)groups.candidate.push(p);else groups.changedBoth.push(p);}
 result.push({...item,base,treeComparison:{sameCurrent:groups.sameCurrent.length,candidate:groups.candidate.length,changedBoth:groups.changedBoth.length},paths:groups});}
fs.writeFileSync('integration-audit/tree-comparison.json',JSON.stringify(result,null,2));
console.log(JSON.stringify(result.filter(r=>r.ancestry).map(r=>({ref:r.ref,...r.treeComparison})),null,2));
