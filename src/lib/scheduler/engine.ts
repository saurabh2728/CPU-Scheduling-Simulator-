import { InputPayload, SchedulerResult } from "./types.js";
import { createProcess } from "./utils.js";
import { fcfs } from "./fcfs.js";
import { sjfNonPreemptive, sjfPreemptive } from "./sjf.js";
import { priorityNonPreemptive, priorityPreemptive } from "./priority.js";
import { roundRobin } from "./roundRobin.js";

export function runSchedulerEngine(payload: InputPayload): SchedulerResult {
  const processes = (payload.processes || []).map(createProcess);
  const contextSwitchTime = Number(payload.contextSwitchTime || 0);
  const timeQuantum = Math.max(1, Number(payload.timeQuantum || 1));
  const algorithm = payload.algorithm || "FCFS";
  const isPreemptive = Boolean(payload.isPreemptive);

  switch (algorithm) {
    case "FCFS":
      return fcfs(processes, contextSwitchTime);
    case "SJF":
      return isPreemptive
        ? sjfPreemptive(processes, contextSwitchTime)
        : sjfNonPreemptive(processes, contextSwitchTime);
    case "Priority":
      return isPreemptive
        ? priorityPreemptive(processes, contextSwitchTime)
        : priorityNonPreemptive(processes, contextSwitchTime);
    case "RR":
      return roundRobin(processes, timeQuantum, contextSwitchTime);
    default:
      throw new Error(`Unsupported algorithm: ${algorithm}`);
  }
}

export function buildComparison(payload: InputPayload): Record<string, SchedulerResult> {
  const base = {
    processes: payload.processes,
    contextSwitchTime: payload.contextSwitchTime,
    timeQuantum: payload.timeQuantum,
  };

  return {
    FCFS: runSchedulerEngine({ ...base, algorithm: "FCFS", isPreemptive: false }),
    "SJF (Non-Preemptive)": runSchedulerEngine({ ...base, algorithm: "SJF", isPreemptive: false }),
    "SJF (Preemptive)": runSchedulerEngine({ ...base, algorithm: "SJF", isPreemptive: true }),
    "Priority (Non-Preemptive)": runSchedulerEngine({ ...base, algorithm: "Priority", isPreemptive: false }),
    "Priority (Preemptive)": runSchedulerEngine({ ...base, algorithm: "Priority", isPreemptive: true }),
    "Round Robin": runSchedulerEngine({ ...base, algorithm: "RR", isPreemptive: false }),
  };
}
