import { Request, Response } from 'express';
import { EventEmitter } from 'events';

// Global event emitter for logs and metrics
export const queueEmitter = new EventEmitter();

export const streamQueueEvents = (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const onEvent = (data: any) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  queueEmitter.on('event', onEvent);

  req.on('close', () => {
    queueEmitter.removeListener('event', onEvent);
  });
};
