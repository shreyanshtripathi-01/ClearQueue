import { queueEmitter } from '../routes/logs.routes';
import { categorizeTicket } from '../services/ai.service';

export interface Job {
  id: string;
  name: string;
  data: any;
  status: 'waiting' | 'active' | 'completed' | 'failed';
  stacktrace?: string[];
  timestamp: number;
}

export let isDbOutageSimulated = false;
export const setDbOutage = (status: boolean) => {
  isDbOutageSimulated = status;
};

class InMemoryQueue {
  private jobs: Map<string, Job> = new Map();
  private waitQueue: string[] = [];

  constructor(public name: string) {}

  async add(name: string, data: any): Promise<Job> {
    const id = Math.random().toString(36).substring(2, 9);
    const job: Job = {
      id,
      name,
      data,
      status: 'waiting',
      timestamp: Date.now()
    };
    this.jobs.set(id, job);
    this.waitQueue.push(id);
    return job;
  }

  async getWaiting(): Promise<Job[]> {
    return this.waitQueue.map(id => this.jobs.get(id)!).filter(Boolean);
  }

  async getActive(): Promise<Job[]> {
    return Array.from(this.jobs.values()).filter(j => j.status === 'active');
  }

  async getCompleted(): Promise<Job[]> {
    return Array.from(this.jobs.values()).filter(j => j.status === 'completed');
  }

  async getFailed(): Promise<Job[]> {
    return Array.from(this.jobs.values()).filter(j => j.status === 'failed');
  }

  async retryJob(id: string) {
    const job = this.jobs.get(id);
    if (job && job.status === 'failed') {
      job.status = 'waiting';
      job.stacktrace = undefined;
      this.waitQueue.push(id);
    }
  }

  getNextJob(): Job | null {
    if (this.waitQueue.length === 0) return null;
    const id = this.waitQueue.shift()!;
    const job = this.jobs.get(id)!;
    job.status = 'active';
    return job;
  }
}

export const ticketQueue = new InMemoryQueue('support-tickets');

// Worker Simulation
const processJob = async (nodeName: string, job: Job) => {
  const { customerId, message } = job.data;
  
  queueEmitter.emit('event', { type: 'log', node: nodeName, msg: `Picked up job ${job.id} for customer ${customerId}` });
  
  // Simulate heavy processing
  await new Promise(res => setTimeout(res, 800 + Math.random() * 500));
  
  if (isDbOutageSimulated) {
    job.status = 'failed';
    job.stacktrace = ['Error: Database Connection Timeout\n    at Object.query (/app/db.js:42:11)\n    at processJob (/app/worker.js:18:5)'];
    queueEmitter.emit('event', { type: 'log', node: nodeName, msg: `CRASH: Database connection timeout on job ${job.id}`, isError: true });
    queueEmitter.emit('event', { type: 'log', node: nodeName, msg: `Job ${job.id} FAILED -> Moved to DLQ.`, isError: true });
    return;
  }

  const category = await categorizeTicket(message);
  job.status = 'completed';
  queueEmitter.emit('event', { type: 'log', node: nodeName, msg: `Job ${job.id} resolved. Category: ${category}` });
};

// Polling loop to simulate concurrent workers
const workerLoop = async (nodeName: string) => {
  while (true) {
    const job = ticketQueue.getNextJob();
    if (job) {
      await processJob(nodeName, job);
    } else {
      await new Promise(res => setTimeout(res, 500));
    }
  }
};

// Start 2 workers
workerLoop('Alpha');
workerLoop('Beta');

// Metrics Emitter Loop
setInterval(async () => {
  const waiting = await ticketQueue.getWaiting();
  const active = await ticketQueue.getActive();
  const completed = await ticketQueue.getCompleted();
  const failed = await ticketQueue.getFailed();

  queueEmitter.emit('event', {
    type: 'metrics',
    counts: { 
      waiting: waiting.length, 
      active: active.length, 
      completed: completed.length, 
      failed: failed.length 
    },
    jobs: {
      waiting: waiting.slice(0, 5),
      active: active.slice(0, 5),
      failed: failed.slice(0, 5)
    }
  });
}, 1000);
