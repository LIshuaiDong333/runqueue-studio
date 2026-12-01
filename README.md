# Runqueue Studio

Compare FCFS, non-preemptive SJF, preemptive shortest remaining time first (SRTF), and Round Robin on the same workload. Inspect every direct CPU handoff and sweep the Round Robin quantum to see how responsiveness and preemption counts change.

[Open the live demo](https://lishuaidong333.github.io/runqueue-studio/) · [Project index](https://github.com/LIshuaiDong333)

![CPU scheduling comparison for four staggered arrivals. SRTF interrupts process A at tick 2 and interrupts B at tick 3.](preview.png)

## Try the convoy effect

1. Open `index.html` in a browser. The default workload starts with a nine-tick process and three shorter jobs.
2. Compare first response and average wait. Select a policy in **Process breakdown** to inspect one process at a time.
3. Change the Round Robin time slice to **1** and click **Run comparison**. Use Tab to enter a timeline and the arrow keys to inspect its slices.

The app runs offline with no installation or build step. Four presets cover a long leading job, idle intervals, simultaneous arrivals, and short jobs that interrupt long jobs. You can edit one to eight processes.

## Reproduce a preemption trace

Select **Short arrivals interrupt a long job**. A arrives at tick 0 with a burst of 12, B at 2 with 5, C at 3 with 1, and D at 8 with 2. The SRTF timeline is A (0–2), B (2–3), C (3–4), B (4–8), D (8–10), A (10–20).

| Policy | Mean wait (ticks) | Direct switches | Preemptions |
| --- | ---: | ---: | ---: |
| FCFS | 8.50 | 3 | 0 |
| SRTF | 2.25 | 5 | 2 |

In **Process breakdown**, choose SRTF and open **Dispatch handoffs**. The first two handoffs interrupt unfinished work. Each remaining handoff follows a completed burst. Under **Policy comparison**, expand **Round Robin time-slice sweep** and select any quantum to apply it to the timelines. The sweep evaluates every positive integer quantum up to the longest burst or the selected quantum, whichever is larger.

## Arrival ripple experiment

On **Convoy effect**, move process A from tick 0 to tick 1 in the Arrival ripple panel. FCFS gives B the CPU at tick 0 in the second run. A now finishes at tick 11 instead of 9, while B finishes nine ticks sooner. Return A to tick 0 to see all four schedules align. [Try the arrival ripple](https://lishuaidong333.github.io/runqueue-studio/#arrival-ripple)

This project extension reruns each policy twice with the same bursts, time slice and editor tie order. For every policy it reports the earliest tick with a different CPU owner, the moved process’s two completion times, and every peer whose completion time changes. Edits to the main workload enter the experiment when you run the comparison again.

## Scheduling assumptions

One CPU, integer ticks, one CPU burst per process, zero context-switch cost. Equal arrival times use editor order. SJF chooses the shortest ready job at each dispatch and resolves ties by arrival and editor order. Round Robin admits arrivals up to and including the end of a slice before returning the interrupted process to the queue. Hatched intervals indicate idle CPU time. SRTF reconsiders the ready set at arrivals and completions. Tied remaining times use arrival and then editor order. A switch counts a direct handoff between different processes. Idle boundaries and renewed quanta for the same process contribute zero switches. A preemption counts a direct handoff while the outgoing process has remaining work.

Wait is turnaround minus CPU burst. Response is the first dispatch time minus arrival. Turnaround is completion time minus arrival.

## Test

With Node.js 18 or newer, run `node --test scheduler.test.js`. The browser and tests share the simulation in `scheduler.js`. The suite checks event-driven SRTF against a single-tick reference implementation on 324 workloads.
