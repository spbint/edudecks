const ts=require('typescript'),cp=require('child_process'),fs=require('fs');
const git=(...a)=>cp.execFileSync('git',a,{encoding:'utf8',maxBuffer:10*1024*1024});
const names=git('diff','--name-only','HEAD','marketplace-physical-launch','--','app/api/marketplace/cart','app/marketplace','lib/shopify').trim().split('\n');
const print=(text,file)=>ts.createPrinter({removeComments:true,newLine:ts.NewLineKind.LineFeed}).printFile(ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS));
const result=[];for(const file of names){if(!/\.tsx?$/.test(file))continue;try{const a=git('show',`HEAD:${file}`),b=git('show',`marketplace-physical-launch:${file}`);result.push({file,same:print(a,file)===print(b,file)});}catch{result.push({file,same:false,oneSideMissing:true});}}
fs.writeFileSync('integration-audit/marketplace-ast.json',JSON.stringify(result,null,2));
console.log(JSON.stringify({same:result.filter(x=>x.same).map(x=>x.file),different:result.filter(x=>!x.same)},null,2));
