export interface Process {
  id: string;
  arrivalTime: number;
  burstTime: number;
  priority: number;
  hasPriority: boolean;
  color: string;

  remainingTime: number;
  startTime: number;
  completionTime: number;
  waitingTime: number;
  turnaroundTime: number;
  responseTime: number;
}

export interface GanttItem {
  processId: string;
  startTime: number;
  endTime: number;
  color: string;
}

export interface SchedulerResult {
  ganttChart: GanttItem[];
  processes: Process[];
  averageWaitingTime: number;
  averageTurnaroundTime: number;
  averageResponseTime: number;
  cpuUtilization: number;
  throughput: number;
}

export interface InputPayload {
  algorithm?: string;
  isPreemptive?: boolean;
  contextSwitchTime?: number;
  timeQuantum?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  processes: any[];
}
