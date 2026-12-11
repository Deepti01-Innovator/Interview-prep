import Anthropic from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';
import { getMember } from './supabase/server';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';

type Img = { media_type: 'image/jpeg' | 'image/png'; data: string };

/** Ask Claude for JSON. Returns the parsed object. */
export async function askJSON<T = any>(prompt: string, opts: { images?: Img[]; maxTokens?: number } = {}): Promise<T> {
  const content: any[] = (opts.images || []).slice(0, 6).map((im) => ({
    type: 'image',
    source: { type: 'base64', media_type: im.media_type, data: im.data },
  }));
  content.push({ type: 'text', text: prompt + '\n\nReply with a single JSON object and nothing else.' });
  const msg = await anthropic.messages.create({
    model: MODEL,
    max_tokens: opts.maxTokens || 3000,
    messages: [{ role: 'user', content }],
  });
  const text = msg.content.map((c: any) => (c.type === 'text' ? c.text : '')).join('');
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < 0) throw new Error('No JSON in reply');
  return JSON.parse(text.slice(start, end + 1));
}

/** Gate for AI routes: signed in and paying. Returns the member or an error response. */
export async function requirePaidMember() {
  const m = await getMember();
  if (!m.user) return { error: NextResponse.json({ error: 'Sign in first' }, { status: 401 }) };
  if (!m.active) return { error: NextResponse.json({ error: 'An active membership is required' }, { status: 402 }) };
  return { member: m };
}

export const clip = (s: unknown, n: number) => String(s ?? '').slice(0, n);
