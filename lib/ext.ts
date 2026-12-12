import { createHash, randomBytes } from 'crypto';
import { NextResponse } from 'next/server';
import { supabaseAdmin } from './supabase/server';

export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');
export const newToken = () => 'opx_' + randomBytes(24).toString('base64url');

// The extension calls the API from chrome-extension:// pages with a bearer token (no cookies), so CORS is open.
export const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Authorization, Content-Type' };
export const extJson = (body: any, status = 200) => NextResponse.json(body, { status, headers: CORS });

/** Resolves a bearer token to a paying member's user id. */
export async function extUser(req: Request): Promise<string | null> {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (!t.startsWith('opx_')) return null;
  const admin = supabaseAdmin();
  const { data } = await admin.from('extension_tokens').select('id,user_id').eq('token_hash', hashToken(t)).maybeSingle();
  if (!data) return null;
  const { data: active } = await admin.rpc('is_active', { uid: data.user_id });
  if (!active) return null;
  await admin.from('extension_tokens').update({ last_used: new Date().toISOString() }).eq('id', data.id);
  return data.user_id;
}
