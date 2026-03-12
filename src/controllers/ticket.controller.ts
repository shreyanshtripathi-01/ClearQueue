import { Request, Response } from 'express';
import { ticketQueue } from '../queue/ticket.queue';

export const submitTicket = async (req: Request, res: Response): Promise<void> => {
  try {
    const { customerId, message } = req.body;

    if (!customerId || !message) {
      res.status(400).json({ error: 'Missing customerId or message' });
      return;
    }

    // Add job to the queue asynchronously
    const job = await ticketQueue.add('process-ticket', { customerId, message });

    // Respond immediately to the user while the queue handles it in the background
    res.status(202).json({
      status: 'accepted',
      ticketId: job.id,
      message: 'Ticket has been queued for AI processing.'
    });

  } catch (error) {
    console.error('Error submitting ticket:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
