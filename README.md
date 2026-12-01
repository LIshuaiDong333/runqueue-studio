# Runqueue Studio

An interactive CPU scheduling lab. Give First Come, First Served, non-preemptive Shortest Job First, and Round Robin the same process arrivals and bursts, then compare their timelines and response, waiting, and turnaround times.

[Open the live demo](https://lishuaidong333.github.io/runqueue-studio/)

![Four processes across 16 CPU ticks. FCFS runs the nine-tick job first, SJF runs the shorter jobs first, and Round Robin interleaves two-tick slices.](preview.png)

## Try the convoy effect

1. Open `index.html` in a browser. The default workload starts with a nine-tick process and three shorter jobs.
2. Compare first response and average wait. Select a policy in **Process breakdown** to inspect one process at a time.
3. Change the Round Robin time slice to **1** and click **Run comparison**. Use Tab to enter a timeline and the arrow keys to inspect its slices.

The app runs offline with no installation or build step. Three presets cover a long leading job, idle intervals, and simultaneous arrivals. You can edit one to eight processes.

## Scheduling assumptions

One CPU, integer ticks, one CPU burst per process, zero context-switch cost. Equal arrival times use editor order. SJF chooses the shortest ready job at each dispatch and resolves ties by arrival and editor order. Round Robin admits arrivals up to and including the end of a slice before returning the interrupted process to the queue. Hatched intervals indicate idle CPU time.

Wait is turnaround minus CPU burst. Response is the first dispatch time minus arrival. Turnaround is completion time minus arrival.

## Test

With Node.js 18 or newer, run `node --test scheduler.test.js`. The simulation logic lives in `scheduler.js`; the browser loads it directly.
