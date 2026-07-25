import { Process } from "./types.js";

export function safeDivide(a: number, b: number): number {
  if (b === 0) return 0;
  return a / b;
}

export function findMetricIndex(metrics: Process[], id: string): number {
  for (let i = 0; i < metrics.length; ++i) {
    if (metrics[i].id === id) return i;
  }
  return -1;
}

export function normalizePriority(items: Process[]) {
  for (const p of items) {
    p.remainingTime = p.burstTime;
    if (!p.hasPriority) p.priority = Number.MAX_SAFE_INTEGER;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createProcess(p: any): Process {
  return {
    id: p.id || "",
    arrivalTime: Number(p.arrivalTime) || 0,
    burstTime: Number(p.burstTime) || 0,
    priority: (p.priority === undefined || p.priority === null || p.priority === "NA") ? Number.MAX_SAFE_INTEGER : Number(p.priority),
    hasPriority: p.priority !== undefined && p.priority !== null && p.priority !== "NA",
    color: p.color || "",

    remainingTime: 0,
    startTime: -1,
    completionTime: -1,
    waitingTime: -1,
    turnaroundTime: -1,
    responseTime: -1,
  };
}
