import axios from 'axios';
import { config } from '../config';

export const categorizeTicket = async (message: string): Promise<string> => {
  if (config.openRouterApiKey === 'mock_key') {
    // Simulate AI latency
    await new Promise(resolve => setTimeout(resolve, 1500));
    const lower = message.toLowerCase();
    if (lower.includes('billing') || lower.includes('invoice')) return 'Billing';
    if (lower.includes('login') || lower.includes('password')) return 'Technical Support';
    return 'General Inquiry';
  }

  try {
    const response = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: 'meta-llama/llama-3-8b-instruct:free',
        messages: [
          {
            role: 'system',
            content: 'You are an AI router. Categorize the user ticket into exactly ONE of these categories: [Billing, Technical Support, Sales, General Inquiry]. Only reply with the category name.'
          },
          { role: 'user', content: message }
        ]
      },
      {
        headers: { Authorization: `Bearer ${config.openRouterApiKey}` }
      }
    );

    return response.data?.choices?.[0]?.message?.content || 'Uncategorized';
  } catch (error) {
    console.error('AI Categorization failed', error);
    return 'Manual Review Required';
  }
};
