// Local integration test only. Pin the official upstream Linux static release and its extracted binary.
// Archive digest source: https://api.github.com/repos/PostgREST/postgrest/releases/tags/v16.8
import { createHash } from 'node:crypto'
import { spawn, execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync, rmSync, renameSync, existsSync, chmodSync } from 'node:fs'
import { createServer } from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import pg from 'pg'

const home=dirname(fileURLToPath(import.meta.url)), bin=join(home,'postgrest')
const artifact='https://github.com/PostgREST/postgrest/releases/download/v16.8/postgrest-v16.8-linux-static-x86-64.tar.xz'
const archiveSHA='b71a3d14938c9539d04080d14ecfb21bf2ee010feb8f20261abd38eabcaf2fac'
const binarySHA='3cef965f90084b02e42d0327e81e3d329d836f315c2af69e6db2bebca0d33aa6'

function assertDigest(file,sha){
 if(createHash('sha256').update(readFileSync(file)).digest('hex')!==sha)
   throw Error('Unexpected PostgREST SHA-256. Check upstream release and local files.')
}
export function ensureRestBinary(){
 if(process.platform!=='linux'||process.arch!=='x64') throw Error('PostgREST test launcher requires Linux x86-64.')
 if(!existsSync(bin)){
  const temp=mkdtempSync(join(home,'.rest-tmp-')), file=join(temp,'rest.tar.xz')
  try{
    execFileSync('curl',['--disable','-fsSL','--proto','=https','--proto-redir','=https','--connect-timeout','20','--max-time','120','--retry','2','-o',file,artifact])
    assertDigest(file,archiveSHA)
    execFileSync('tar',['-xJf',file,'-C',temp,'postgrest'])
    const checked=join(temp,'postgrest')
    assertDigest(checked,binarySHA)
    chmodSync(checked,0o700)
    renameSync(checked,bin)
  } finally { rmSync(temp,{recursive:true,force:true}) }
 }
 assertDigest(bin,binarySHA)
 return bin
}
async function checkRole(uri){
 const u=new URL(uri)
 if(!['postgres:','postgresql:'].includes(u.protocol) || !['127.0.0.1','localhost'].includes(u.hostname) || !u.port || u.search || u.hash || !/^[\w-]+$/.test(u.username) || !u.password || !/^\/[\w-]+$/.test(u.pathname)) throw Error('Expected a password-protected loopback PostgreSQL URL with explicit port and database.')
 u.hostname='127.0.0.1'
 const client=new pg.Client({host:'127.0.0.1',port:Number(u.port),user:u.username,database:u.pathname.slice(1),password:decodeURIComponent(u.password),ssl:false,connectionTimeoutMillis:3000})
 try{
   await client.connect()
   const {rows}=await client.query(`
    select 1 from pg_roles r where r.rolname=current_user and not r.rolsuper and not r.rolinherit and not r.rolbypassrls
    and not r.rolcreaterole and not r.rolcreatedb and not r.rolreplication and r.rolcanlogin
    and not pg_has_role(r.oid,(select datdba from pg_database where datname=current_database()),'member')
    and pg_has_role(r.rolname,'anon','member') and pg_has_role(r.rolname,'authenticated','member')`)
   if(rows.length!==1) throw Error('Role rejected')
 } catch {throw Error('PostgREST requires a local non-owner, NOINHERIT, unprivileged authenticator role granted anon and authenticated.')}
 finally{await client.end()}
 return u.href
}
const freePort=()=>new Promise((resolve,reject)=>{
 const server=createServer()
 server.once('error',reject)
 server.listen(0,'127.0.0.1',()=>{ const {port}=server.address(); server.close(()=>resolve(port)) })
})

export async function startRest(localPostgresURL,jwtSecret){
 if(typeof jwtSecret!=='string'||Buffer.byteLength(jwtSecret)<32||/^[\s@{]/.test(jwtSecret)) throw Error('Expected a raw, disposable HS256 test secret of at least 32 bytes.')
 const uri=await checkRole(localPostgresURL)
 const exe=ensureRestBinary(), port=await freePort(), url='http://127.0.0.1:'+port
 const child=spawn(exe,[],{stdio:'ignore',env:{
   LANG:'C.UTF-8', PGRST_SERVER_HOST:'127.0.0.1',PGRST_SERVER_PORT:String(port),
   PGRST_DB_URI:uri,PGRST_DB_ANON_ROLE:'anon',PGRST_DB_SCHEMAS:'public',PGRST_DB_CONFIG:'false',
   PGRST_JWT_SECRET:jwtSecret,PGRST_JWT_AUD:'authenticated',PGRST_JWT_ROLE_CLAIM_KEY:'.role',
   PGRST_DB_POOL:'4',PGRST_LOG_LEVEL:'error',GHCRTS:'-N2'
 }})
 let ended=false
 const stopped=new Promise(resolve=>{const done=()=>{ended=true;resolve()};child.once('error',done);child.once('exit',done)})
 async function close(){
   if(ended)return
   child.kill('SIGTERM')
   const guard=setTimeout(()=>{if(!ended)child.kill('SIGKILL')},3000)
   try{await stopped}finally{clearTimeout(guard)}
 }
 for(let i=0;i<80 && !ended;i++){
   try{
     const ready=await fetch(url+'/',{signal:AbortSignal.timeout(500),redirect:'error'})
     await ready.body?.cancel()
     if(ready.ok&&!ended)return {url,close}
   }catch{}
   await sleep(100)
 }
 await close()
 throw Error('Local PostgREST 16.8 did not become ready.')
}
