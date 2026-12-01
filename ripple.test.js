const test = require('node:test');
const assert = require('node:assert/strict');
const {arrivalRipple} = require('./scheduler.js');
const jobs = [{id:'A',arrival:0,burst:9},{id:'B',arrival:0,burst:2},{id:'C',arrival:1,burst:1},{id:'D',arrival:2,burst:4}];

test('delaying A by one tick exposes the FCFS convoy and peer completion effects', () => {
  const result=arrivalRipple(jobs,'fcfs',2,'A',1);
  assert.deepEqual(result.divergence,{tick:0,from:'A',to:'B'});
  assert.deepEqual(result.finishes.map(x=>x.delta),[2,-9,0,0]);
  assert.equal(jobs[0].arrival,0);
});

test('identical arrivals produce identical ownership on all four policies', () => {
  for(const policy of ['fcfs','sjf','srtf','rr']) {
    const result=arrivalRipple(jobs,policy,2,'A',0);
    assert.equal(result.divergence,null);
    assert.ok(result.finishes.every(x=>x.delta===0));
  }
});
test('time before first dispatch can switch to idle and invalid arrivals are rejected', () => {
  const jobs=[{id:'A',arrival:3,burst:2}];
  assert.deepEqual(arrivalRipple(jobs,'rr',1,'A',5).divergence,{tick:3,from:'A',to:null});
  assert.throws(()=>arrivalRipple(jobs,'srtf',2,'A',100));
  assert.throws(()=>arrivalRipple(jobs,'rr',2,'B',0));
});
