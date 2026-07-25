import { Process, SchedulerResult } from "./types.js";
import { safeDivide } from "./utils.js";

export function fcfs(processes: Process[], contextSwitchTime: number): SchedulerResult {
  const sortedProcesses = [...processes].sort((a, b) => a.arrivalTime - b.arrivalTime);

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
  let totalWaitingTime = 0;
  let totalTurnaroundTime = 0;
  let totalResponseTime = 0;
  let totalBurstTime = 0;

  for (let i = 0; i < sortedProcesses.length; ++i) {
    const p = { ...sortedProcesses[i] };

    if (currentTime < p.arrivalTime) {
      currentTime = p.arrivalTime;
    }

    p.startTime = currentTime;
    p.responseTime = currentTime - p.arrivalTime;
    p.completionTime = currentTime + p.burstTime;
    p.waitingTime = currentTime - p.arrivalTime;
    p.turnaroundTime = p.completionTime - p.arrivalTime;
    p.remainingTime = 0;

    result.ganttChart.push({
      processId: p.id,
      startTime: currentTime,
      endTime: p.completionTime,
      color: p.color,
    });

    currentTime = p.completionTime;
    if (i < sortedProcesses.length - 1) {
      currentTime += contextSwitchTime;
    }

    totalWaitingTime += p.waitingTime;
    totalTurnaroundTime += p.turnaroundTime;
    totalResponseTime += p.responseTime;
    totalBurstTime += p.burstTime;

    result.processes.push(p);
  }

  if (sortedProcesses.length > 0) {
    result.averageWaitingTime = totalWaitingTime / sortedProcesses.length;
    result.averageTurnaroundTime = totalTurnaroundTime / sortedProcesses.length;
    result.averageResponseTime = totalResponseTime / sortedProcesses.length;
    result.cpuUtilization = safeDivide(totalBurstTime, currentTime) * 100.0;
    result.throughput = safeDivide(sortedProcesses.length, currentTime);
  }

  return result;
}
