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
  for (const p of ["fcfs", "sjf", "rr"]) {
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
  for (const policy of ["fcfs", "sjf", "rr"]) {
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
