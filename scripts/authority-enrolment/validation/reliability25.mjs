import {nativeDatabase} from './pg.mjs';
import {postgres} from '@embedded-postgres/linux-x64';
import {dirname} from 'node:path';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const db=await nativeDatabase(dirname(postgres));
const read=name=>readFileSync(new URL('staging/'+name+'-25.sql',import.meta.url),'utf8');
try{
 await db.exec(`create schema authority_enrolment_private;
 create schema cron;
 create table cron.job(jobid int,jobname text,schedule text);
 create table cron.job_run_details(jobid int,start_time timestamptz,end_time timestamptz,status text);
 set search_path=authority_enrolment_private,public;
 create table watch_groups(jurisdiction text,source_id text,version int,url text,shard int);
 create table watch_runs(id int,shard int,issued timestamptz,claimed timestamptz,retry_of int);
 create table watch_log(run_id int,jurisdiction text,source_id text,version int,detail text,outcome text,fingerprint text);
 insert into watch_groups values ('GB-SCT','GB-SCT-KB',2,'https://www.gov.scot/publications/home-education-guidance-2/pages/3/',0);
 insert into watch_runs values(1,0,now()-interval '6 hours',now(),null);
 insert into watch_log values(1,'GB-SCT','GB-SCT-KB',2,'HTTP 202','failed',null);`);
 const v=read('pending-retry');
 await db.exec(v.slice(v.indexOf('create or replace view'),v.indexOf('revoke all')));
 const count=async n=>assert.equal((await db.query('select * from authority_enrolment_private.retry_targets')).rows.length,n);
 await count(1);
 for(const reason of ['HTTP 403','HTTP 404','TLS connection failed','Unlisted redirect host blocked','Network or timeout']){
  await db.query('update authority_enrolment_private.watch_log set detail=$1',[reason]);await count(reason==='Network or timeout'?1:0);
 }
 await db.exec("update watch_log set detail='HTTP 202';update watch_groups set url='https://example.org/'");await count(0);
 await db.exec(`update watch_groups set url='https://www.gov.scot/publications/home-education-guidance-2/pages/3/';
 update watch_runs set issued=now()-interval '2 hours'`);await count(0);
 await db.exec(`update watch_runs set issued=now()-interval '6 hours';insert into watch_runs values(2,0,now(),now(),null)`);await count(0);
 await db.exec(`truncate watch_runs,watch_log;
 insert into cron.job values(1,'governance-source-watch','17 18 * * *');
 insert into cron.job_run_details select 1,t,t+interval '10 second','succeeded' from generate_series(timestamptz '2026-12-22 18:17Z',timestamptz '2026-12-23 18:17Z',interval '1 day') t;
 insert into watch_runs select row_number() over(order by start_time),0,start_time,start_time,null from cron.job_run_details;
 insert into watch_log select id,'GB-SCT','GB-SCT-KB',2,'Page text','unchanged','digest' from watch_runs;`);
 const audit=read('scheduled-reliability').replaceAll('now()', "timestamptz '2026-12-24 09:00Z'");
 const state=async expected=>assert.equal((await db.query(audit)).rows[0].reliability,expected);
 await state('both first passes');
 await db.exec("update watch_log set outcome='failed',fingerprint=null where run_id=2");await state('unresolved');
 await db.exec("insert into watch_runs select 3,0,issued+interval '6 hours',claimed+interval '6 hours',2 from watch_runs where id=2;insert into watch_log values(3,'GB-SCT','GB-SCT-KB',2,'Page text','unchanged','digest')");await state('retry dependent');
 await db.exec("insert into watch_log select * from watch_log where run_id=1");await state('incomplete');
 await db.exec("delete from watch_log where run_id=1");await state('incomplete');
 console.log('PASS scoped delayed retry, access controls, batch timing, missing, duplicate and retry-dependent checks');
}finally{await db.close()}
