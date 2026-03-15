# ClearQueue: AI Event-Driven Helpdesk

ClearQueue is a robust, asynchronous backend architecture designed for processing heavy loads of support tickets without blocking the main API thread.

## Architecture

When a client submits a support ticket, the API does not process it synchronously. Instead, it relies on an Event-Driven Architecture:
1. Producer: The API instantly places the ticket data into a Redis Queue (BullMQ) and returns an HTTP 202 Accepted.
2. Queue: Redis holds the jobs in memory safely, ensuring no tickets are lost during traffic spikes.
3. Consumer (Worker): A background worker process picks up the jobs one-by-one.
4. AI Service: The worker passes the ticket text to a language model to automatically determine the urgency and category (e.g., Billing, Tech Support).

## Tech Stack
- Node.js, Express, TypeScript
- Redis & BullMQ
- OpenRouter API (LLM)

## Running Locally

1. Install dependencies:
   npm install

2. Make sure you have a local Redis instance running, or provide an Upstash Redis URL in the .env file:
   PORT=5000
   REDIS_URL=redis://localhost:6379
   OPENROUTER_API_KEY=your_key

3. Start the server:
   npm run dev

4. Submit a ticket:
   curl -X POST http://localhost:5000/api/v1/tickets \
   -H "Content-Type: application/json" \
   -d '{"customerId":"user_123", "message":"I need help resetting my password"}'
