const {PGlite}=require('./pg/node_modules/@electric-sql/pglite');
const {pgcrypto}=require('./pg/node_modules/@electric-sql/pglite/dist/contrib/pgcrypto.cjs');
(async()=>{const db=new PGlite({extensions:{pgcrypto}});try{await db.exec('create schema extensions; create extension pgcrypto with schema extensions;');console.log(JSON.stringify(await db.query("select encode(extensions.digest('test','sha256'),'hex') is not null as digest_available")));}finally{await db.close()}})().catch(e=>{console.error(e.message);process.exitCode=1});
