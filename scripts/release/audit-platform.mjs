// Static inventory. Do not log source lines, environment values or any database content.
import {readFileSync,readdirSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {join} from "node:path";
const read=p=>readFileSync(p,"utf8");
function walk(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(d=>{
  const p=join(dir,d.name);
  return d.isDirectory()?walk(p):d.isFile()?[p]:[];
 });
}
const files=["app","components","lib","scripts","supabase/functions","tests"].filter(existsSync).flatMap(walk).filter(f=>/\.[cm]?[jt]sx?$/.test(f));
const pages=files.filter(p=>p.startsWith("app/")&&/\/(page|route)\.[jt]sx?$/.test(p));
const routes=new Set(pages.map(p=>p.slice(3).replace(/\/(page|route)\.[jt]sx?$/,"").replace(/\/\([^)]+\)/g,"")||"/"));
const links=new Map();
const large=[];
let client=0,lines=0,tests=0;
for(const file of files){
 const s=read(file);
 const n=s.split("\n").length;
 lines+=n;
 if(/\.(test|spec)\./.test(file))tests++;
 if(n>=2000)large.push([file,n]);
 if(/^\s*["']use client["']/.test(s))client++;
 if(!/^(app|components|lib)\//.test(file)||/\.(test|spec)\./.test(file))continue;
 for(const match of s.matchAll(/(?:href\s*[:=]\s*\{?\s*|router\.(?:push|replace)\(\s*)["'`](\/(?:my-|clean-my-|authority-service)[a-z0-9/-]*)[?"'`#]/gi)){
  const path=match[1].replace(/\/$/,"");
  if(!routes.has(path))links.set(path,(links.get(path)||0)+1);
 }
}
console.log("ML54 inventory",JSON.stringify({files:files.length,lines,client,tests,pages:pages.length,over2000:large.length}));
console.log("ML54 large",JSON.stringify(large.sort((a,b)=>b[1]-a[1]).slice(0,10)));
console.log("ML54 links",JSON.stringify([...links].sort((a,b)=>b[1]-a[1]).slice(0,30)));
const migrations=readdirSync("supabase/migrations").filter(f=>f.endsWith(".sql")).sort();
console.log("ML54 migrations",migrations.length);
for(let i=0;i<migrations.length;i+=5){
 console.log("ML54 sql",JSON.stringify(migrations.slice(i,i+5).map(f=>[f,createHash("sha256").update(read("supabase/migrations/"+f).replace(/\r\n/g,"\n").trim()).digest("hex")])));
}
