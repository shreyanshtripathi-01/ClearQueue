import express from 'express';
import path from 'path';
import { config } from './config';
import { submitTicket } from './controllers/ticket.controller';
import { ticketQueue, setDbOutage, isDbOutageSimulated } from './queue/ticket.queue';
import { streamQueueEvents } from './routes/logs.routes';

const app = express();
app.use(express.json());

// Serve the Ultimate Infrastructure Dashboard
app.use(express.static(path.join(__dirname, '../public')));

// SSE Endpoint for Live Metrics & Logs
app.get('/api/logs', streamQueueEvents);

// Original Route
app.post('/api/v1/tickets', submitTicket);

// Admin Control: Inject 10 heavy jobs
app.post('/api/admin/inject', async (req, res) => {
  for (let i = 0; i < 10; i++) {
    await ticketQueue.add('process-ticket', { 
      customerId: `CUST-${Math.floor(Math.random()*1000)}`, 
      message: 'I need help resetting my password for my account.' 
    });
  }
  res.json({ success: true, message: 'Injected 10 jobs into Redis.' });
});

// Admin Control: Toggle DB Outage
app.post('/api/admin/outage', (req, res) => {
  setDbOutage(!isDbOutageSimulated);
  res.json({ success: true, isOutage: isDbOutageSimulated });
});

// Admin Control: Retry Dead Letters
app.post('/api/admin/retry', async (req, res) => {
  const failedJobs = await ticketQueue.getFailed();
  for (const job of failedJobs) {
    await ticketQueue.retryJob(job.id);
  }
  res.json({ success: true, message: `Retried ${failedJobs.length} dead letters.` });
});

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'clearqueue-api' });
});

app.listen(config.port, () => {
  console.log(`ClearQueue API running on port ${config.port}`);
});
