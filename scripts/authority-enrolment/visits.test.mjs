import test from 'node:test';
import assert from 'node:assert/strict';
import {options,agenda,localDay} from '../../app/authority-service/visits.ts';
const file={owner:'Officer',assigned:true,history:[]};
const booked={...file,history:[{action:'schedule',starts:'2026-12-31T18:00:00Z',details:{}}]};
test('record only after start by current officer',()=>{
 assert.deepEqual(options(file,0),['schedule']);
 assert.deepEqual(options({...file,owner:null},0),[]);
 assert.deepEqual(options(booked,0),['move','cancel']);
 assert.ok(options(booked,Infinity).includes('record'));
 assert.ok(!options({...booked,assigned:false},Infinity).includes('record'));
});
test('cancelling follow-up preserves action plan',()=>{
 const pending={...file,history:[{action:'cancel',details:{plan:'Check'}}]};
 assert.deepEqual(options(pending,0),['follow','resolve']);
 assert.deepEqual(options({...pending,assigned:false},0),['follow']);
 assert.deepEqual(agenda([pending],''),[]);
});
test('agenda uses device month and chronological order',()=>{
 const early={...file,history:[{action:'move',starts:'2026-12-15T01:00:00Z'}]};
 assert.deepEqual(agenda([file,booked,early],''),[early,booked]);
 const month=localDay(booked.history[0].starts).slice(0,7);
 assert.deepEqual(agenda([booked],month),[booked]);
});
