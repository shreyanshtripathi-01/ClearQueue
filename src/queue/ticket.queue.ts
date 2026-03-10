import { Queue, Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { config } from '../config';
import { categorizeTicket } from '../services/ai.service';

const connection = new IORedis(config.redisUrl, {
  maxRetriesPerRequest: null,
});

// The Queue allows us to add jobs
export const ticketQueue = new Queue('support-tickets', { connection });

// The Worker processes jobs one by one asynchronously
const worker = new Worker('support-tickets', async (job: Job) => {
  const { customerId, message } = job.data;
  
  console.log(`[Worker] Processing ticket ${job.id} for customer ${customerId}...`);
  
  try {
    const category = await categorizeTicket(message);
    
    // Simulate updating a database with the result
    console.log(`[Worker] Ticket ${job.id} resolved. Category: ${category}`);
    
  } catch (error) {
    console.error(`[Worker] Failed to process ticket ${job.id}:`, error);
    throw error; // Let BullMQ handle retries
  }
}, { connection });

worker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed with error ${err.message}`);
});
