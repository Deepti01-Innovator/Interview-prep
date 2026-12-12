import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/server';
import { scoreInterview, transcriptToQA } from '@/lib/mockscore';

// The video service calls this when the transcript is ready; we score the interview automatically.
export async function POST(req: Request) {
  const secret = new URL(req.url).searchParams.get('secret');
  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const ev: any = await req.json().catch(() => ({}));
  const admin = supabaseAdmin();
  const { data: vi } = await admin.from('video_interviews').select('*').eq('conversation_id', ev.conversation_id).maybeSingle();
  if (!vi) return NextResponse.json({ ok: true });
  if (ev.event_type === 'system.shutdown' && vi.status === 'active') await admin.from('video_interviews').update({ status: 'ended' }).eq('id', vi.id);
  if (ev.event_type === 'application.transcription_ready' && vi.status !== 'scored') {
    const qa = transcriptToQA(ev.properties?.transcript || []);
    if (!qa.length) { await admin.from('video_interviews').update({ status: 'failed' }).eq('id', vi.id); return NextResponse.json({ ok: true }); }
    const { session } = await scoreInterview(vi.user_id, { type: vi.interview_type, company: vi.company, role: vi.role, qa, jobId: vi.job_id, kind: 'video' });
    await admin.from('video_interviews').update({ status: 'scored', session_id: session?.id }).eq('id', vi.id);
  }
  return NextResponse.json({ ok: true });
}
