const fs=require('fs');
function read(name){let file='',out=[];for(const l of fs.readFileSync(`integration-audit/${name}-lint.log`,'utf8').split(/\r?\n/)){
 if(/^C:\\/.test(l)){file=l.replace(/\\\.w\\/,'\\');continue}let m=l.match(/^\s*\d+:\d+\s+(error|warning)\s+(.*?)\s{2,}(@?[^\s]+)$/);if(m)out.push([file,m[1],m[2],m[3]].join(' | '));}return new Set(out)}
const main=read('main'),feature=read('feature'),candidate=read('publish-candidate'),different=[...candidate].filter(x=>!main.has(x)&&!feature.has(x));fs.writeFileSync('integration-audit/lint-diagnostic-comparison.json',JSON.stringify({main:main.size,feature:feature.size,candidate:candidate.size,different},null,2));console.log(JSON.stringify({main:main.size,feature:feature.size,candidate:candidate.size,different:different.length}));
