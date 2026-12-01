"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { simulate } = require("./scheduler.js");
const task = (id, arrival, burst) => ({ id, arrival, burst });

test("FCFS handles two idle gaps and computes per-process metrics", () => {
  const result = simulate([task("A", 2, 3), task("B", 3, 2), task("C", 9, 1)], "fcfs");
  assert.deepEqual(result.timeline.map(s => [s.id, s.start, s.end]), [
    [null, 0, 2], ["A", 2, 5], ["B", 5, 7], [null, 7, 9], ["C", 9, 10]
  ]);
  assert.deepEqual(result.rows[1], { id: "B", finish: 7, turnaround: 4, wait: 2, response: 2 });
});

test("SJF is non-preemptive and breaks ties by arrival then input order", () => {
  const tasks = [task("D", 3, 2), task("A", 0, 8), task("B", 1, 2), task("C", 1, 2)];
  assert.deepEqual(simulate(tasks, "sjf").timeline.map(s => s.id), ["A", "B", "C", "D"]);
});

test("RR admits boundary arrivals before requeueing the running process", () => {
  const result = simulate([task("A", 0, 5), task("B", 2, 2)], "rr", 2);
  assert.deepEqual(result.timeline.map(s => [s.id, s.start, s.end]), [
    ["A", 0, 2], ["B", 2, 4], ["A", 4, 6], ["A", 6, 7]
  ]);
  assert.deepEqual(result.averages, { wait: 1, response: 0, turnaround: 4.5 });
});

test("empty queues admit simultaneous arrivals in input order", () => {
  const tasks = [task("A", 12, 1), task("B", 12, 1)];
  for (const p of ["fcfs", "sjf", "srtf", "rr"]) {
    assert.deepEqual(simulate(tasks, p).timeline.map(s => s.id), [null, "A", "B"]);
  }
});

test("invalid input is rejected at the model boundary", () => {
  for (const bad of [[], [task("X", 0, 0)], [task("X", 1.5, 4)], [task("X", 0, 1), task("X", 1, 2)]]) {
    assert.throws(() => simulate(bad, "fcfs"));
  }
  assert.throws(() => simulate([task("A", 0, 1)], "rr", 0));
  assert.throws(() => simulate([task("A", 0, 1)], "fifo"));
});

test("all policies consume each burst exactly and preserve input", () => {
  const tasks = Array.from({ length: 8 }, (_, index) => Object.freeze(task(String(index), index * 7, 30)));
  Object.freeze(tasks);
  for (const policy of ["fcfs", "sjf", "srtf", "rr"]) {
    const run = simulate(tasks, policy, 1);
    let clock = 0;
    for (const segment of run.timeline) {
      assert.equal(segment.start, clock);
      assert.ok(segment.end > segment.start);
      clock = segment.end;
    }
    assert.equal(run.end, clock);
    for (const t of tasks) {
      const segments = run.timeline.filter(s => s.id === t.id);
      assert.equal(segments.reduce((n, s) => n + s.end - s.start, 0), t.burst);
      const row = run.rows.find(r => r.id === t.id);
      assert.equal(row.response, segments[0].start - t.arrival);
      assert.equal(row.wait, row.turnaround - t.burst);
      assert.ok(row.wait >= row.response && row.response >= 0);
    }
  }
});

test("new short arrivals preempt twice, with completions distinguished from interruptions", () => {
  const tasks = [task("A", 0, 12), task("B", 2, 5), task("C", 3, 1), task("D", 8, 2)];
  const run = simulate(tasks, "srtf");
  assert.deepEqual(run.timeline.map(s => [s.id, s.start, s.end]), [
    ["A", 0, 2], ["B", 2, 3], ["C", 3, 4], ["B", 4, 8], ["D", 8, 10], ["A", 10, 20]
  ]);
  assert.equal(run.contextSwitches, 5);
  assert.deepEqual(run.switches.filter(e => e.preempted).map(e => e.tick), [2, 3]);
  assert.equal(run.preemptions, 2);
  assert.equal(run.averages.wait, 2.25);
  assert.equal(simulate(tasks, "fcfs").averages.wait, 8.5);
});

test("a tied arrival leaves SRTF's owner running without a spurious handoff", () => {
  const run = simulate([task("A", 0, 4), task("B", 2, 2)], "srtf");
  assert.deepEqual(run.timeline.map(s => [s.id, s.end]), [["A", 4], ["B", 6]]);
  assert.equal(run.preemptions, 0);
});

test("idle transitions and same-owner RR quanta do not count as switches", () => {
  const run = simulate([task("A", 2, 3), task("B", 9, 3)], "rr", 1);
  assert.equal(run.preemptions, 0);
  assert.equal(run.contextSwitches, 0);
  const overlap = simulate([task("A", 0, 4), task("B", 1, 1)], "rr", 1);
  assert.deepEqual(overlap.switches, [
    {tick: 1, from: "A", to: "B", preempted: true},
    {tick: 2, from: "B", to: "A", preempted: false}
  ]);
});

test("event-driven SRTF agrees with a tick-based oracle on 324 small workloads", () => {
  for (let a = 1; a <= 4; a++) for (let b = 1; b <= 3; b++) for (let c = 1; c <= 3; c++) {
    for (let t1 = 0; t1 < 3; t1++) for (let t2 = 0; t2 < 3; t2++) {
      const jobs = [task("A", 0, a), task("B", t1, b), task("C", t2, c)];
      const remaining = jobs.map(j => j.burst);
      const expected = [];
      for (let tick = 0; remaining.some(n => n > 0); tick++) {
        const ready = [0, 1, 2].filter(i => remaining[i] && jobs[i].arrival <= tick);
        ready.sort((i, j) => remaining[i] - remaining[j] || jobs[i].arrival - jobs[j].arrival || i - j);
        if (ready.length) remaining[ready[0]]--;
        expected.push(ready.length ? jobs[ready[0]].id : null);
      }
      const observed = simulate(jobs, "srtf").timeline.flatMap(s => Array(s.end - s.start).fill(s.id));
      assert.deepEqual(observed, expected);
    }
  }
});
