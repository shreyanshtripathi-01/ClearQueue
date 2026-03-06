import express from 'express';
import { config } from './config';
import { submitTicket } from './controllers/ticket.controller';
import './queue/ticket.queue'; // Initialize the worker

const app = express();
app.use(express.json());

app.post('/api/v1/tickets', submitTicket);

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'clearqueue-api' });
});

app.listen(config.port, () => {
  console.log(`ClearQueue API running on port ${config.port}`);
});
