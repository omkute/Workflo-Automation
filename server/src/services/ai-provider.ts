import OpenAI from 'openai';
import prisma from '../db/prisma.js';
import crypto from 'crypto';

interface LLMInput {
  action: string;
  prompt?: string;
  model?: string;
  text?: string;
}

export async function executeLLM(nodeData: Record<string, unknown>, userId: string): Promise<{
  output: string;
  model: string;
  usage?: { prompt: number; completion: number };
}> {
  const action = nodeData.action as string || 'custom';
  const model = nodeData.model as string || 'gpt-4';
  const customPrompt = nodeData.prompt as string || '';
  const inputText = nodeData._inputText as string || 'Sample input text';

  const userApiKeys = await prisma.apiKey.findMany({
    where: { userId, provider: 'openai', isActive: true },
    orderBy: { createdAt: 'desc' },
    take: 1,
  });

  let apiKey: string | null = null;
  if (userApiKeys.length > 0) {
    apiKey = process.env.OPENAI_API_KEY || null;
  }

  const openai = apiKey ? new OpenAI({ apiKey }) : null;

  let prompt = '';
  let systemPrompt = '';

  switch (action) {
    case 'summarize':
      systemPrompt = 'You are a helpful assistant that summarizes text.';
      prompt = `Summarize the following text:\n\n${inputText}`;
      break;
    case 'classify':
      systemPrompt = 'You are a classifier that categorizes text.';
      prompt = `Classify this text into one of these categories: positive, negative, neutral.\n\nText: ${inputText}`;
      break;
    case 'extract':
      systemPrompt = 'You are an extraction assistant that pulls key information.';
      prompt = `Extract key information from the following text:\n\n${inputText}`;
      break;
    case 'custom':
      systemPrompt = 'You are a helpful assistant.';
      prompt = customPrompt.replace('{{input}}', inputText).replace('{{text}}', inputText);
      break;
    default:
      prompt = inputText;
  }

  if (openai) {
    try {
      const completion = await openai.chat.completions.create({
        model: model === 'gpt-3.5-turbo' ? 'gpt-3.5-turbo' : 'gpt-4',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 1000,
      });

      const output = completion.choices[0]?.message?.content || 'No response';
      const usage = completion.usage 
        ? { prompt: completion.usage.prompt_tokens, completion: completion.usage.completion_tokens }
        : undefined;

      return { output, model, usage };
    } catch (error) {
      console.error('OpenAI API error:', error);
      return {
        output: `Error calling OpenAI: ${error instanceof Error ? error.message : 'Unknown error'}. Using simulated response.`,
        model,
      };
    }
  }

  return {
    output: `[Simulated ${action}] Processed: ${inputText.substring(0, 100)}...`,
    model: `${model} (simulated)`,
  };
}

export function hashApiKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}