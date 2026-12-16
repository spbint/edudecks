// Only for a new disposable loopback Postgres database. No external SMTP, accounts or saved tokens.
import { randomBytes, createHmac, createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { createServer as httpServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
const dir = fileURLToPath(new URL('.', import.meta.url));
const host = '127.0.0.1';
const allowed = /^[a-z0-9._+-]+@(?:[a-z0-9.-]+\.(?:test|invalid)|example\.(?:com|org|net))$/i;
const listen = async server => { server.listen(0, host); await once(server,'listening'); return server.address().port; };
const jwtPart = x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function admin(secret) {
  const payload = jwtPart({alg:'HS256',typ:'JWT'}) + '.' + jwtPart({role:'service_role',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+90});
  return payload + '.' + createHmac('sha256',secret).update(payload).digest('base64url');
}
// Minimal loopback-only inbox for disposable @*.test recipients. Never relays mail.
function mailbox(inbox) {
  return createServer(socket=>{
    let buf='', data=false, recipient='';
    socket.setTimeout(12000,()=>socket.destroy());
    socket.on('error',()=>socket.destroy());
    const send=x=>socket.write(x+'\r\n');
    send('220 localhost test SMTP');
    socket.on('data',bytes=>{
      buf+=bytes.toString('utf8');
      if (buf.length>65536) return socket.destroy();
      for (;;) {
        if (data) {
          const end=buf.indexOf('\r\n.\r\n');
          if(end<0) break;
          const message=buf.slice(0,end).replace(/=\r\n/g,'');
          const otp=message.match(/LOCALCODE(\d{6})END/);
          if (recipient && otp) inbox.set(recipient,otp[1]);
          data=false;recipient='';buf=buf.slice(end+5);send('250 accepted');continue;
        }
        const end=buf.indexOf('\r\n');
        if(end<0) break;
        const line=buf.slice(0,end);buf=buf.slice(end+2);
        if (/^RCPT TO:/i.test(line)) {
          const email=(line.match(/<([^>]+)>/)?.[1]??'').toLowerCase();
          if(!allowed.test(email)) {send('550 fictional recipients only'); continue;}
          recipient=email;send('250 OK');
        } else if(/^DATA/i.test(line)&&recipient) {data=true;send('354 continue');}
        else if(/^QUIT/i.test(line)) {socket.end('221 bye\r\n');return;}
        else if(/^EHLO/i.test(line)) send('250-localhost\r\n250 8BITMIME');
        else send('250 OK');
      }
    });
  });
}
// RFC 6238 for the ephemeral factor enrolled on this fixture only.
function totp(secret) {
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits='';
  for(const letter of secret.toUpperCase().replace(/=+$/,'')){
    const pos=alphabet.indexOf(letter);
    if(pos<0)throw Error('Unexpected TOTP key format');
    bits+=pos.toString(2).padStart(5,'0');
  }
  const key=Buffer.from(bits.match(/.{8}/g).map(s=>parseInt(s,2)));
  const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const hash=createHmac('sha1',key).update(counter).digest();
  return String((hash.readUInt32BE(hash[19]&15)&0x7fffffff)%1000000).padStart(6,'0');
}
export async function startAuth(localPostgresURL) {
  if(createHash('sha256').update(readFileSync(dir+'auth')).digest('hex')!=='0c4419a973d08a623e6b2a773f6f719924144e27469c8386c59b551950fe795b')throw Error('Check the local Supabase Auth binary version');
  const db=new URL(localPostgresURL);
  if(!['postgres:','postgresql:'].includes(db.protocol)||!['127.0.0.1','localhost'].includes(db.hostname)||!db.port||![...db.searchParams.keys()].every(k=>k==='sslmode'))throw Error('Use an isolated local PostgreSQL instance on an explicit port');
  if(!existsSync(dir+'auth'))throw Error('Run auth-lab/install.sh first');
  db.hostname=host;
  const pgAdmin=new pg.Client({connectionString:db.toString()});
  await pgAdmin.connect();
  const pwd=randomBytes(22).toString('hex');
  try {
    await pgAdmin.query("BEGIN");
    await pgAdmin.query("CREATE ROLE fixture_auth LOGIN PASSWORD '"+pwd+"'");
    await pgAdmin.query("CREATE SCHEMA auth AUTHORIZATION fixture_auth");
    await pgAdmin.query("ALTER ROLE fixture_auth SET search_path=auth");
    await pgAdmin.query("COMMIT");
  } finally {await pgAdmin.end()}
  db.username='fixture_auth';db.password=pwd;db.searchParams.set('sslmode','disable');
  const inbox=new Map(),factors=new Map(),smtp=mailbox(inbox);
  const templates=httpServer((_,res)=>{res.setHeader('Content-Type','text/html');res.end('<p>LOCALCODE{{ .Token }}END</p>')});
  const reserve=createServer();
  const jwtSecret=randomBytes(36).toString('hex');
  let proc;
  async function close(){
    inbox.clear();factors.clear();
    if(proc && proc.exitCode===null&&!proc.signalCode) {
      proc.kill('SIGTERM');
      const timer=setTimeout(()=>proc.kill('SIGKILL'),1500);
      await once(proc,'exit').catch(()=>{}); clearTimeout(timer);
    }
    templates.closeAllConnections();templates.close();smtp.close();reserve.close();
  }
  try {
    const port=await listen(reserve),url='http://'+host+':'+port;
    const smtpPort=await listen(smtp),template='http://'+host+':'+(await listen(templates))+'/mail';
    reserve.close();
    const env={PATH:process.env.PATH, PORT:String(port),API_EXTERNAL_URL:url,GOTRUE_API_HOST:host,
      GOTRUE_SITE_URL:url,GOTRUE_DB_DRIVER:'postgres',GOTRUE_DB_DATABASE_URL:db.toString(),DATABASE_URL:db.toString(),
      GOTRUE_DB_NAMESPACE:'auth',GOTRUE_JWT_SECRET:jwtSecret,GOTRUE_JWT_AUD:'authenticated',GOTRUE_JWT_DEFAULT_GROUP_NAME:'authenticated',
      GOTRUE_JWT_EXP:'3600',GOTRUE_DISABLE_SIGNUP:'true',GOTRUE_EXTERNAL_EMAIL_ENABLED:'true',
      GOTRUE_MAILER_AUTOCONFIRM:'false',GOTRUE_MAILER_TEMPLATES_MAGIC_LINK:template,GOTRUE_MAILER_TEMPLATES_CONFIRMATION:template,
      GOTRUE_SMTP_HOST:host,GOTRUE_SMTP_PORT:String(smtpPort),GOTRUE_SMTP_ADMIN_EMAIL:'noreply@demo.test',GOTRUE_SMTP_MAX_FREQUENCY:'1s',
      GOTRUE_MFA_TOTP_ENROLL_ENABLED:'true',GOTRUE_MFA_TOTP_VERIFY_ENABLED:'true'};
    proc=spawn(dir+'auth',[],{cwd:dir,env,stdio:['ignore','pipe','pipe']});
    let diagnostics='';
    const collect=x=>{diagnostics=(diagnostics+x.toString()).slice(-6000)};
    proc.stdout.on('data',collect);proc.stderr.on('data',collect);
    await once(proc,'spawn');
    for(let i=0;;i++) {
      if(proc.exitCode!==null||i>200)throw Error('Auth startup failed '+diagnostics.replaceAll(jwtSecret,'[omitted]').replaceAll(pwd,'[omitted]').slice(-720));
      if(await fetch(url+'/health',{signal:AbortSignal.timeout(1000)}).then(r=>r.ok).catch(()=>false))break;
      await delay(50);
    }
    async function call(path,body,bearer=null) {
      const res=await fetch(url+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(bearer?{Authorization:'Bearer '+bearer}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(10000)});
      const reply=await res.json().catch(()=>({}));
      if(!res.ok)throw Error('Local Auth '+path+' returned '+res.status+' '+(reply.error_code??''));
      return reply;
    }
    async function register(email){
      if(!allowed.test(email))throw Error('Use only fictional test mailboxes');
      const user=await call('/admin/users',{email,email_confirm:true,role:'authenticated'},admin(jwtSecret));
      return user.id;
    }
    async function login(email,{mfa=false}={}){
      if(!allowed.test(email))throw Error('Use only fictional test mailboxes');
      email=email.toLowerCase();inbox.delete(email);
      await call('/otp',{email,create_user:false});
      for(let i=0;i<40&&!inbox.get(email);i++)await delay(50);
      const token=inbox.get(email);inbox.delete(email);
      if(!token)throw Error('No OTP delivered to fictional local mailbox');
      let session=await call('/verify',{email,token,type:'email'});
      const beforeMfa=session;
      if(mfa){
        let current=factors.get(email);
        if(!current){
          const first=await call('/factors',{factor_type:'totp',friendly_name:'Local officer fixture'},session.access_token);
          current={id:first.id,secret:first.totp.secret};
          factors.set(email,current);
        }
        const challenge=await call('/factors/'+current.id+'/challenge',{},session.access_token);
        session=await call('/factors/'+current.id+'/verify',{challenge_id:challenge.id,code:totp(current.secret)},session.access_token);
      }
      const user=await call('/user',null,session.access_token);
      const claims=JSON.parse(Buffer.from(session.access_token.split('.')[1],'base64url'));
      if(claims.aud!=='authenticated'||claims.role!=='authenticated'||claims.sub!==user.id||user.email!==email||claims.aal!==(mfa?'aal2':'aal1'))throw Error('Unexpected identity or assurance');
      return {...session,user,beforeMfa};
    }
    return {url,jwtSecret,register,login,close};
  }catch(err){await close();throw err}
}
