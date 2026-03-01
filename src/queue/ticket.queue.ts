import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../config';
import { categorizeTicket } from '../services/ai.service';
import { queueEmitter } from '../routes/logs.routes';

const connection = new IORedis(config.redisUrl, {
  maxRetriesPerRequest: null,
});

export const ticketQueue = new Queue('support-tickets', { connection });

export let isDbOutageSimulated = false;

export const setDbOutage = (status: boolean) => {
  isDbOutageSimulated = status;
};

// Broadcasts metrics every 1 second
setInterval(async () => {
  const [waiting, active, completed, failed] = await Promise.all([
    ticketQueue.getWaitingCount(),
    ticketQueue.getActiveCount(),
    ticketQueue.getCompletedCount(),
    ticketQueue.getFailedCount()
  ]);
  
  // Also grab the latest jobs for the Bull-Board table
  const waitingJobs = await ticketQueue.getWaiting(0, 4);
  const activeJobs = await ticketQueue.getActive(0, 4);
  const failedJobs = await ticketQueue.getFailed(0, 4);
  
  const extractData = (j: Job) => ({ id: j.id, name: j.name, data: j.data, stacktrace: j.stacktrace, timestamp: j.timestamp });

  queueEmitter.emit('event', {
    type: 'metrics',
    counts: { waiting, active, completed, failed },
    jobs: {
      waiting: waitingJobs.map(extractData),
      active: activeJobs.map(extractData),
      failed: failedJobs.map(extractData)
    }
  });
}, 1000);

const processJob = (nodeName: string) => async (job: Job) => {
  const { customerId, message } = job.data;
  
  queueEmitter.emit('event', { type: 'log', node: nodeName, msg: `Picked up job ${job.id} for customer ${customerId}` });
  
  // Simulate heavy processing
  await new Promise(res => setTimeout(res, 800 + Math.random() * 500));
  
  if (isDbOutageSimulated) {
    queueEmitter.emit('event', { type: 'log', node: nodeName, msg: `CRASH: Database connection timeout on job ${job.id}`, isError: true });
    throw new Error('Database Connection Timeout');
  }

  const category = await categorizeTicket(message);
  queueEmitter.emit('event', { type: 'log', node: nodeName, msg: `Job ${job.id} resolved. Category: ${category}` });
};

// Initialize 2 Concurrent Workers to prove horizontal scaling
export const workerA = new Worker('support-tickets', processJob('Alpha'), { connection, concurrency: 1 });
export const workerB = new Worker('support-tickets', processJob('Beta'), { connection, concurrency: 1 });

const attachListeners = (worker: Worker, name: string) => {
  worker.on('failed', (job, err) => {
    queueEmitter.emit('event', { type: 'log', node: name, msg: `Job ${job?.id} FAILED -> Moved to DLQ.`, isError: true });
  });
};

attachListeners(workerA, 'Alpha');
attachListeners(workerB, 'Beta');
