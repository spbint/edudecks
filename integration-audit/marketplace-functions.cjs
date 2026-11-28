const cp=require('child_process'),ts=require('typescript'),fs=require('fs');
const files=['lib/shopify/client.ts','lib/shopify/inventory.ts','app/api/marketplace/cart/route.ts','app/marketplace/products/[handle]/AddToCartPanel.tsx'];
const print=ts.createPrinter({removeComments:true,newLine:ts.NewLineKind.LineFeed});
function funcs(ref,file){let text=cp.execFileSync('git',['show',`${ref}:${file}`],{encoding:'utf8',maxBuffer:4*1024*1024});let sf=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,file.endsWith('.tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS),m=new Map();for(let n of sf.statements){if(ts.isFunctionDeclaration(n)&&n.name)m.set(n.name.text,print.printNode(ts.EmitHint.Unspecified,n,sf));}return m}
let out=[];for(let f of files){let a=funcs('HEAD',f),b=funcs('marketplace-physical-launch',f);out.push({file:f,same:[...a.keys()].filter(k=>b.get(k)===a.get(k)),different:[...a.keys()].filter(k=>b.has(k)&&b.get(k)!==a.get(k)),mainOnly:[...a.keys()].filter(k=>!b.has(k)),oldOnly:[...b.keys()].filter(k=>!a.has(k))});}
fs.writeFileSync('integration-audit/marketplace-functions.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out,null,2));
