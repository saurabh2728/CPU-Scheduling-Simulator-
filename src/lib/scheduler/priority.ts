import { Process, SchedulerResult } from "./types.js";
import { safeDivide, findMetricIndex, normalizePriority } from "./utils.js";

export function priorityNonPreemptive(processes: Process[], contextSwitchTime: number): SchedulerResult {
  const pool = processes.map(p => ({ ...p }));
  const metrics = processes.map(p => ({ ...p }));
  normalizePriority(pool);
  normalizePriority(metrics);

  const result: SchedulerResult = {
    ganttChart: [],
    processes: [],
    averageWaitingTime: 0,
    averageTurnaroundTime: 0,
    averageResponseTime: 0,
    cpuUtilization: 0,
    throughput: 0,
  };

  let currentTime = 0;
  let completed = 0;
  let totalWaitingTime = 0;
  let totalTurnaroundTime = 0;
  let totalResponseTime = 0;
  let totalBurstTime = 0;

  while (completed < processes.length) {
    let selectedIdx = -1;
    let highestPriority = Number.MAX_SAFE_INTEGER;

    for (let i = 0; i < pool.length; ++i) {
      if (pool[i].arrivalTime <= currentTime && pool[i].remainingTime > 0 && pool[i].priority < highestPriority) {
        highestPriority = pool[i].priority;
        selectedIdx = i;
      }
    }

    if (selectedIdx === -1) {
      currentTime++;
      continue;
    }

    const selected = pool[selectedIdx];
    const mIdx = findMetricIndex(metrics, selected.id);
    const m = metrics[mIdx];

    m.startTime = currentTime;
    m.responseTime = currentTime - m.arrivalTime;

    result.ganttChart.push({
      processId: selected.id,
      startTime: currentTime,
      endTime: currentTime + selected.burstTime,
      color: selected.color,
    });

    currentTime += selected.burstTime;
    m.completionTime = currentTime;
    m.turnaroundTime = m.completionTime - m.arrivalTime;
    m.waitingTime = m.turnaroundTime - m.burstTime;
    m.remainingTime = 0;

    if (completed < processes.length - 1) {
      currentTime += contextSwitchTime;
    }

    totalWaitingTime += m.waitingTime;
    totalTurnaroundTime += m.turnaroundTime;
    totalResponseTime += m.responseTime;
    totalBurstTime += m.burstTime;

    selected.remainingTime = 0;
    completed++;
  }

  result.processes = metrics;

  if (processes.length > 0) {
    result.averageWaitingTime = totalWaitingTime / processes.length;
    result.averageTurnaroundTime = totalTurnaroundTime / processes.length;
    result.averageResponseTime = totalResponseTime / processes.length;
    result.cpuUtilization = safeDivide(totalBurstTime, currentTime) * 100.0;
    result.throughput = safeDivide(processes.length, currentTime);
  }

  return result;
}

function selectHighestPriority(pool: Process[], currentTime: number): number {
  let selectedIdx = -1;
  let highestPriority = Number.MAX_SAFE_INTEGER;

  for (let i = 0; i < pool.length; ++i) {
    if (pool[i].arrivalTime <= currentTime && pool[i].remainingTime > 0 && pool[i].priority < highestPriority) {
      highestPriority = pool[i].priority;
      selectedIdx = i;
    }
  }

  return selectedIdx;
}

export function priorityPreemptive(processes: Process[], contextSwitchTime: number): SchedulerResult {
  const pool = processes.map(p => ({ ...p }));
  const metrics = processes.map(p => ({ ...p }));
  normalizePriority(pool);
  normalizePriority(metrics);

  const result: SchedulerResult = {
    ganttChart: [],
    processes: [],
    averageWaitingTime: 0,
    averageTurnaroundTime: 0,
    averageResponseTime: 0,
    cpuUtilization: 0,
    throughput: 0,
  };

  let currentTime = Number.MAX_SAFE_INTEGER;
  for (const p of processes) {
    currentTime = Math.min(currentTime, p.arrivalTime);
  }
  if (currentTime === Number.MAX_SAFE_INTEGER) currentTime = 0;

  let completed = 0;
  let prevIdx = -1;
  let totalWaitingTime = 0;
  let totalTurnaroundTime = 0;
  let totalResponseTime = 0;
  let totalBurstTime = 0;

  while (completed < processes.length) {
    let selectedIdx = selectHighestPriority(pool, currentTime);

    if (selectedIdx === -1) {
      currentTime++;
      continue;
    }

    if (prevIdx !== -1 && prevIdx !== selectedIdx) {
      const reevaluatedIdx = selectHighestPriority(pool, currentTime + contextSwitchTime);
      if (reevaluatedIdx !== prevIdx) {
        currentTime += contextSwitchTime;
        selectedIdx = reevaluatedIdx;
      } else {
        selectedIdx = prevIdx;
      }
    }

    if (selectedIdx === -1) {
      currentTime++;
      continue;
    }

    const selected = pool[selectedIdx];
    const mIdx = findMetricIndex(metrics, selected.id);
    const m = metrics[mIdx];

    if (m.startTime < 0) {
      m.startTime = currentTime;
      m.responseTime = currentTime - m.arrivalTime;
    }

    let nextArrival = Number.MAX_SAFE_INTEGER;
    for (const p of pool) {
      if (p.arrivalTime > currentTime && p.remainingTime > 0) {
        nextArrival = Math.min(nextArrival, p.arrivalTime);
      }
    }

    const completion = currentTime + selected.remainingTime;
    const runUntil = (nextArrival < completion && nextArrival !== Number.MAX_SAFE_INTEGER) ? nextArrival : completion;

    result.ganttChart.push({
      processId: selected.id,
      startTime: currentTime,
      endTime: runUntil,
      color: selected.color,
    });

    const executed = runUntil - currentTime;
    selected.remainingTime -= executed;
    m.remainingTime -= executed;

    if (selected.remainingTime === 0) {
      completed++;
      m.completionTime = runUntil;
      m.turnaroundTime = m.completionTime - m.arrivalTime;
      m.waitingTime = m.turnaroundTime - m.burstTime;

      totalWaitingTime += m.waitingTime;
      totalTurnaroundTime += m.turnaroundTime;
      totalResponseTime += m.responseTime;
      totalBurstTime += m.burstTime;
    }

    prevIdx = selectedIdx;
    currentTime = runUntil;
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
