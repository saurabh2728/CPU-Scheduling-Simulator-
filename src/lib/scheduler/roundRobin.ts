import { Process, SchedulerResult } from "./types.js";
import { safeDivide, findMetricIndex } from "./utils.js";

function enqueueArrivals(
  pool: Process[],
  readyQueue: number[],
  state: { nextArrivalIdx: number },
  currentTime: number
) {
  while (state.nextArrivalIdx < pool.length && pool[state.nextArrivalIdx].arrivalTime <= currentTime) {
    if (pool[state.nextArrivalIdx].remainingTime > 0) {
      readyQueue.push(state.nextArrivalIdx);
    }
    state.nextArrivalIdx++;
  }
}

export function roundRobin(processes: Process[], timeQuantum: number, contextSwitchTime: number): SchedulerResult {
  const pool = processes.map(p => ({ ...p, remainingTime: p.burstTime }));
  const metrics = processes.map(p => ({ ...p, remainingTime: p.burstTime }));

  const result: SchedulerResult = {
    ganttChart: [],
    processes: [],
    averageWaitingTime: 0,
    averageTurnaroundTime: 0,
    averageResponseTime: 0,
    cpuUtilization: 0,
    throughput: 0,
  };

  if (pool.length === 0) {
    result.processes = metrics;
    return result;
  }

  pool.sort((a, b) => a.arrivalTime - b.arrivalTime);

  let currentTime = pool[0].arrivalTime;
  const state = { nextArrivalIdx: 0 };
  let completed = 0;
  let totalWaitingTime = 0;
  let totalTurnaroundTime = 0;
  let totalResponseTime = 0;
  let totalBurstTime = 0;

  const readyQueue: number[] = [];
  enqueueArrivals(pool, readyQueue, state, currentTime);

  let prevMetricIdx = -1;

  while (completed < processes.length) {
    if (readyQueue.length === 0) {
      if (state.nextArrivalIdx >= pool.length) break;
      currentTime = Math.max(currentTime, pool[state.nextArrivalIdx].arrivalTime);
      enqueueArrivals(pool, readyQueue, state, currentTime);
    }

    const queueIdx = readyQueue.shift()!;
    const current = pool[queueIdx];

    const metricIdx = findMetricIndex(metrics, current.id);

    if (prevMetricIdx !== -1 && prevMetricIdx !== metricIdx) {
      currentTime += contextSwitchTime;
      enqueueArrivals(pool, readyQueue, state, currentTime);
    }

    const m = metrics[metricIdx];

    if (m.startTime < 0) {
      m.startTime = currentTime;
      m.responseTime = currentTime - m.arrivalTime;
    }

    const execTime = Math.min(timeQuantum, current.remainingTime);

    result.ganttChart.push({
      processId: current.id,
      startTime: currentTime,
      endTime: currentTime + execTime,
      color: current.color,
    });

    currentTime += execTime;
    current.remainingTime -= execTime;
    m.remainingTime -= execTime;
    enqueueArrivals(pool, readyQueue, state, currentTime);

    if (current.remainingTime === 0) {
      completed++;
      m.completionTime = currentTime;
      m.turnaroundTime = m.completionTime - m.arrivalTime;
      m.waitingTime = m.turnaroundTime - m.burstTime;

      totalWaitingTime += m.waitingTime;
      totalTurnaroundTime += m.turnaroundTime;
      totalResponseTime += m.responseTime;
      totalBurstTime += m.burstTime;
    } else {
      readyQueue.push(queueIdx);
    }

    prevMetricIdx = metricIdx;
  }

  result.processes = metrics;

  if (processes.length > 0) {
    result.averageWaitingTime = totalWaitingTime / processes.length;
    result.averageTurnaroundTime = totalTurnaroundTime / processes.length;
    result.averageResponseTime = totalResponseTime / processes.length;

    let maxCompletion = 0;
    let minArrival = Number.MAX_SAFE_INTEGER;
    for (const p of result.processes) {
      maxCompletion = Math.max(maxCompletion, p.completionTime);
      minArrival = Math.min(minArrival, p.arrivalTime);
    }
    const totalExecutionTime = maxCompletion - minArrival;
    result.cpuUtilization = safeDivide(totalBurstTime, totalExecutionTime) * 100.0;
    result.throughput = safeDivide(processes.length, totalExecutionTime);
  }

  return result;
}
