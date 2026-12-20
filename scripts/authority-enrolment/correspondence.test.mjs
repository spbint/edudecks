import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {dueText,indexThread,verifiedBytes} from '../../app/authority-service/correspondence.ts';

test('UTC deadline remains current throughout due day',()=>{
 assert.match(dueText('2026-12-18','2026-12-18'),/^Due today/);
 assert.match(dueText('2026-12-18','2026-12-19'),/^Overdue/);
 assert.match(dueText('2026-12-18','2026-12-17'),/^Reply due/);
});
test('notes and acknowledgements do not satisfy a request',()=>{
 const history=[{operation:'send',id:'1'},{operation:'note',id:'2'},{operation:'ack',id:'3',target:'1'}];
 const index=indexThread(history);
 assert.equal(index.sent.size,1);
 assert.equal(index.acks.get('1').id,'3');
 assert.equal(index.answered.size,0);
 assert.ok(indexThread([{operation:'send',id:'4',target:'1'},...history]).answered.has('1'));
});
test('hash verification rejects altered attachments',async()=>{
 const digest=createHash('sha256').update('abc').digest('hex');
 assert.equal(Buffer.from(await verifiedBytes('YWJj',digest)).toString(),'abc');
 await assert.rejects(verifiedBytes('YWJk',digest));
});
