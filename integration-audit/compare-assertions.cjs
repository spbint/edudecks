const fs=require('fs');
function parse(name){let s=fs.readFileSync(`integration-audit/${name}-tests.log`,'utf8').replace(/\x1b\[[0-9;]*m/g,'');let lines=s.split(/\r?\n/), out=[];
 for(let i=0;i<lines.length;i++){if(!/^ FAIL  /.test(lines[i]))continue;let j=i+1;while(j<lines.length&&!lines[j].trim())j++;let detail=(lines[j]||'').replace('edu-dashboard\\.w\\','edu-dashboard\\');out.push({test:lines[i].trim(),detail:detail.trim()});}return out;}
let main=parse('main'),feature=parse('feature'),current=parse('publish-candidate');
let lookup=new Set([...main,...feature].map(x=>JSON.stringify(x)));
let unmatched=current.filter(x=>!lookup.has(JSON.stringify(x)));
let result={main:main.length,feature:feature.length,current:current.length,unmatched};
fs.writeFileSync('integration-audit/assertion-comparison.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
