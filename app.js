"use strict";

const $ = id => document.getElementById(id);
const letters = "ABCDEFGH";
const colors = ["#f4ae76", "#9ac49f", "#aabde6", "#e8cd72", "#c4a5d2", "#80c6c2", "#e8a1ab", "#b6c98f"];
const presets = {
  convoy: [[0, 9], [0, 2], [1, 1], [2, 4]],
  interrupts: [[0, 12], [2, 5], [3, 1], [8, 2]],
  idle: [[2, 3], [3, 2], [11, 3], [17, 2]],
  batch: [[0, 6], [0, 2], [0, 5], [0, 3], [0, 1]]
};
const names = { fcfs: "First Come, First Served", sjf: "Shortest Job First", srtf: "Shortest Remaining Time First", rr: "Round Robin" };
const policyHints = { fcfs: "Arrival order", sjf: "Non-preemptive", srtf: "Arrival-driven", rr: "Time slice" };
let runs = {};
let lastWorkload = null;

function element(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function badge(id) {
  const node = element("span", id, "process-badge");
  node.style.backgroundColor = colors[letters.indexOf(id)];
  return node;
}

function rows() {
  return Array.from($("task-rows").children);
}

function markEdited() {
  $("preset").value = "custom";
  for (const button of $("sweep").querySelectorAll("button")) button.disabled = true;
  $("status").textContent = "Edited workload. Run the comparison to refresh results.";
  $("error").hidden = true;
}

function updateEditorButtons() {
  const tasks = rows();
  $("add").disabled = tasks.length >= 8;
  for (const row of tasks) row.querySelector("button").disabled = tasks.length < 2;
}

function addRow(id, arrival, burst) {
  const row = element("tr");
  row.dataset.id = id;
  const key = element("th");
  key.scope = "row";
  key.append(badge(id));
  row.append(key);
  for (const [field, value, min, max] of [["arrival", arrival, 0, 99], ["burst", burst, 1, 30]]) {
    const cell = element("td");
    const input = element("input");
    Object.assign(input, { type: "number", min, max, step: 1, value, required: true });
    input.setAttribute("aria-label", "Process " + id + " " + field);
    cell.append(input);
    row.append(cell);
  }
  const action = element("td");
  const remove = element("button", "×", "remove");
  remove.type = "button";
  remove.setAttribute("aria-label", "Remove process " + id);
  remove.addEventListener("click", () => {
    row.remove();
    updateEditorButtons();
    $("add").focus();
    markEdited();
  });
  action.append(remove);
  row.append(action);
  $("task-rows").append(row);
  updateEditorButtons();
}

function loadPreset(key) {
  $("task-rows").replaceChildren();
  presets[key].forEach(([arrival, burst], index) => addRow(letters[index], arrival, burst));
  $("quantum").value = "2";
  runComparison();
}

function showTimeline(policy, run, quantum) {
  const wrap = element("div", undefined, "track");
  const heading = element("div", undefined, "track-head");
  heading.append(element("h3", names[policy]), element("span", policy === "rr" ? "Slice " + quantum : policyHints[policy]));
  const rail = element("div", undefined, "rail");
  rail.setAttribute("role", "group");
  rail.setAttribute("aria-label", names[policy] + " timeline. Use the arrow keys to inspect slices.");
  const readout = element("span", "", "readout");
  const axis = element("div", undefined, "axis");
  axis.append(element("span", "0"), readout, element("span", String(run.end)));
  run.timeline.forEach(({ id, start, end }, index) => {
    const percent = (end - start) / run.end * 100;
    const name = id === null ? "Idle" : "Process " + id;
    const message = name + " · ticks " + start + "–" + end;
    const part = element("button", percent >= 5.5 ? (id || "–") : "", id === null ? "slice idle" : "slice");
    part.type = "button";
    part.tabIndex = index === 0 ? 0 : -1;
    part.setAttribute("aria-label", message);
    part.title = message;
    part.style.width = percent + "%";
    if (id !== null) part.style.backgroundColor = colors[letters.indexOf(id)];
    function inspect() { readout.textContent = message; }
    part.addEventListener("mouseenter", inspect);
    part.addEventListener("focus", () => {
      rail.querySelector('[tabindex="0"]').tabIndex = -1;
      part.tabIndex = 0;
      inspect();
    });
    part.addEventListener("click", inspect);
    part.addEventListener("keydown", event => {
      const targets = { ArrowLeft: Math.max(0, index - 1), ArrowRight: Math.min(run.timeline.length - 1, index + 1), Home: 0, End: run.timeline.length - 1 };
      if (Object.hasOwn(targets, event.key)) {
        event.preventDefault();
        rail.children[targets[event.key]].focus();
      }
    });
    rail.append(part);
  });
  wrap.append(heading, rail, axis);
  return wrap;
}

function fillMetrics() {
  const table = $("details");
  table.replaceChildren();
  const run = runs[$("detail-policy").value];
  const events = $("handoffs");
  events.replaceChildren();
  for (const event of run.switches) {
    const row = element("tr");
    const cause = event.preempted ? "Preemption" : "Completion";
    row.append(...[event.tick, event.from, event.to, cause].map(value => element("td", String(value))));
    events.append(row);
  }
  $("no-handoffs").hidden = run.switches.length > 0;
  for (const item of run.rows) {
    const row = element("tr");
    const key = element("th");
    key.scope = "row";
    key.append(badge(item.id));
    row.append(key, ...["finish", "wait", "response", "turnaround"].map(field => element("td", String(item[field]))));
    table.append(row);
  }
}

function fillQuantumSweep(tasks, current) {
  const body = $("sweep");
  body.replaceChildren();
  const last = Math.max(current, ...tasks.map(task => task.burst));
  for (let quantum = 1; quantum <= last; quantum++) {
    const run = Runqueue.simulate(tasks, "rr", quantum);
    const row = element("tr");
    const cell = element("th");
    cell.scope = "row";
    const pick = element("button", String(quantum), "quantum-pick");
    pick.type = "button";
    pick.setAttribute("aria-label", "Apply time slice " + quantum);
    pick.setAttribute("aria-pressed", String(quantum === current));
    pick.addEventListener("click", () => {
      $("quantum").value = quantum;
      runComparison();
      $("sweep").querySelector('[aria-pressed="true"]').focus();
    });
    cell.append(pick);
    row.append(cell, element("td", run.averages.response.toFixed(2)),
      element("td", run.averages.wait.toFixed(2)), element("td", String(run.preemptions)));
    body.append(row);
  }
}

function runComparison() {
  const tasks = rows().map(row => {
    const inputs = row.querySelectorAll("input");
    return { id: row.dataset.id, arrival: inputs[0].valueAsNumber, burst: inputs[1].valueAsNumber };
  });
  const quantum = $("quantum").valueAsNumber;
  try {
    runs = Object.fromEntries(Object.keys(names).map(policy => [policy, Runqueue.simulate(tasks, policy, quantum)]));
  } catch (err) {
    $("error").textContent = err.message;
    $("error").hidden = false;
    $("workload").querySelector(":invalid")?.focus();
    return;
  }
  $("error").hidden = true;
  $("timelines").replaceChildren();
  $("averages").replaceChildren();
  for (const [policy, run] of Object.entries(runs)) {
    $("timelines").append(showTimeline(policy, run, quantum));
    const row = element("tr");
    const key = element("th", policy.toUpperCase());
    key.scope = "row";
    row.append(key, ...["wait", "response", "turnaround"].map(field => element("td", run.averages[field].toFixed(2))));
    row.append(element("td", String(run.contextSwitches)), element("td", String(run.preemptions)));
    $("averages").append(row);
  }
  $("span").textContent = runs.fcfs.end + " ticks";
  $("legend").replaceChildren();
  for (const task of tasks) {
    const item = element("span", undefined, "legend-item");
    item.append(badge(task.id), document.createTextNode("Process " + task.id));
    $("legend").append(item);
  }
  if (runs.fcfs.timeline.some(slice => slice.id === null)) {
    const item = element("span", undefined, "legend-item");
    item.append(element("i", "", "idle"), document.createTextNode("Idle"));
    $("legend").append(item);
  }
  $("status").textContent = tasks.length + (tasks.length === 1 ? " process" : " processes") + " compared across 4 policies.";
  fillMetrics();
  fillQuantumSweep(tasks, quantum);
  lastWorkload = {tasks, quantum};
  const picker = $("ripple-process");
  const previous = picker.value;
  picker.replaceChildren(...tasks.map(task => new Option(task.id, task.id)));
  if (tasks.some(task => task.id === previous)) picker.value = previous;
  suggestArrival();
}

$("workload").addEventListener("input", markEdited);
$("workload").addEventListener("submit", event => { event.preventDefault(); runComparison(); });
$("preset").addEventListener("change", event => loadPreset(event.target.value));
$("detail-policy").addEventListener("change", fillMetrics);
$("add").addEventListener("click", () => {
  const id = Array.from(letters).find(letter => !rows().some(row => row.dataset.id === letter));
  if (id) {
    addRow(id, 0, 3);
    $("task-rows").lastElementChild.querySelector("input").focus();
    markEdited();
  }
});
function suggestArrival() {
  const source = lastWorkload.tasks.find(task => task.id === $("ripple-process").value);
  $("ripple-arrival").value = source.arrival === 99 ? 98 : source.arrival + 1;
  renderRipple();
}

function renderRipple() {
  const {tasks, quantum} = lastWorkload;
  const id = $("ripple-process").value;
  const original = tasks.find(task => task.id === id).arrival;
  const value = $("ripple-arrival").valueAsNumber;
  const body = $("ripple-rows");
  body.replaceChildren();
  if (!Number.isInteger(value) || value < 0 || value > 99) {
    $("ripple-note").textContent = "Choose a whole arrival tick from 0 to 99.";
    return;
  }
  $("ripple-note").textContent = id + " arrives at tick " + original + " in the last completed run, and at tick " +
    value + " in this replay. Peer shifts are changes in absolute completion time.";
  for (const policy of Object.keys(names)) {
    const {divergence, finishes} = Runqueue.arrivalRipple(tasks, policy, quantum, id, value);
    const own = finishes.find(row => row.id === id);
    const peers = finishes.filter(row => row.id !== id && row.delta !== 0);
    const at = divergence ? "t" + divergence.tick + " · " + (divergence.from ?? "Idle") + " → " +
      (divergence.to ?? "Idle") : "Identical";
    const row = element("tr");
    const shift = peers.map(peer => peer.id + " " + (peer.delta > 0 ? "+" : "") + peer.delta).join(", ");
    row.append(element("th", policy.toUpperCase()), element("td", at),
      element("td", own.from + " → " + own.to), element("td", shift || "None"));
    body.append(row);
  }
}

$("ripple-process").addEventListener("change", suggestArrival);
$("ripple-arrival").addEventListener("input", renderRipple);
loadPreset("convoy");
