const fs=require('fs'),crypto=require('crypto');
function read(name){let text=fs.readFileSync(`integration-audit/${name}-tests.log`,'utf8').replace(/\x1b\[[0-9;]*m/g,'').replace(/edu-dashboard\\\.w\\/g,'edu-dashboard\\');let re=/^ FAIL  (.+)$/gm, found=[...text.matchAll(re)],m=new Map();
 for(let i=0;i<found.length;i++){let start=found[i].index,end=i+1<found.length?found[i+1].index:text.length;let block=text.slice(start,end).replace(/\n\s*⎯+\[\d+\/\d+\]⎯[\s\S]*$/,'').replace(/:\d+:\d+/g,':line:column').replace(/^(\s*)\d+\|/gm,'$1line|').replace(/\s+$/gm,'').trim();m.set(found[i][1],crypto.createHash('sha256').update(block).digest('hex'));}return m}
let a=read('main'),b=read('feature'),c=read('publish-candidate'),different=[];for(let [name,hash] of c)if(a.get(name)!==hash&&b.get(name)!==hash)different.push(name);
fs.writeFileSync('integration-audit/failure-block-comparison.json',JSON.stringify({different},null,2));console.log(JSON.stringify({current:c.size,different},null,2));
