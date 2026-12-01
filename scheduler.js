(function (root) {
  "use strict";

  const policies = ["fcfs", "sjf", "rr"];

  function validate(tasks, quantum) {
    if (!Array.isArray(tasks) || tasks.length < 1 || tasks.length > 8) {
      throw new Error("Use between 1 and 8 processes.");
    }
    const ids = new Set();
    for (const task of tasks) {
      if (!task || typeof task.id !== "string" || !task.id.trim() || ids.has(task.id)) {
        throw new Error("Each process needs a unique name.");
      }
      ids.add(task.id);
      if (!Number.isInteger(task.arrival) || task.arrival < 0 || task.arrival > 99) {
        throw new Error("Arrival times must be whole numbers from 0 to 99.");
      }
      if (!Number.isInteger(task.burst) || task.burst < 1 || task.burst > 30) {
        throw new Error("Burst lengths must be whole numbers from 1 to 30.");
      }
    }
    if (!Number.isInteger(quantum) || quantum < 1 || quantum > 30) {
      throw new Error("Time slice must be a whole number from 1 to 30.");
    }
  }

  function simulate(tasks, policy, quantum = 2) {
    validate(tasks, quantum);
    if (!policies.includes(policy)) throw new Error("Unknown scheduling policy.");
    const pending = tasks.map((t, index) => ({
      ...t, index, remaining: t.burst, first: null, finish: null
    })).sort((a, b) => a.arrival - b.arrival || a.index - b.index);
    const ready = [];
    const timeline = [];
    let clock = 0;
    let next = 0;
    function admitArrivals() {
      while (next < pending.length && pending[next].arrival <= clock) ready.push(pending[next++]);
    }
    while (ready.length || next < pending.length) {
      if (!ready.length && next < pending.length && clock < pending[next].arrival) {
        timeline.push({ id: null, start: clock, end: pending[next].arrival });
        clock = pending[next].arrival;
      }
      admitArrivals();
      if (policy === "sjf") {
        ready.sort((a, b) => a.burst - b.burst || a.arrival - b.arrival || a.index - b.index);
      }
      const task = ready.shift();
      if (task.first === null) task.first = clock;
      const duration = policy === "rr" ? Math.min(quantum, task.remaining) : task.remaining;
      timeline.push({ id: task.id, start: clock, end: clock + duration });
      clock += duration;
      task.remaining -= duration;
      admitArrivals();
      if (task.remaining) ready.push(task);
      else task.finish = clock;
    }
    const rows = pending.sort((a, b) => a.index - b.index).map(task => ({
      id: task.id,
      finish: task.finish,
      turnaround: task.finish - task.arrival,
      wait: task.finish - task.arrival - task.burst,
      response: task.first - task.arrival
    }));
    const mean = key => rows.reduce((total, row) => total + row[key], 0) / rows.length;
    return {
      rows, timeline, end: clock,
      averages: { wait: mean("wait"), response: mean("response"), turnaround: mean("turnaround") }
    };
  }

  const api = { simulate };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Runqueue = api;
})(globalThis);
