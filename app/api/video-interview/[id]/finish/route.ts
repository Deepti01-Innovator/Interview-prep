import { NextResponse } from 'next/server';
import { getMember, supabaseAdmin } from '@/lib/supabase/server';
import { scoreInterview, transcriptToQA } from '@/lib/mockscore';

export const maxDuration = 120;

// Ends the video call and returns the score. If the transcript webhook hasn't arrived yet,
// it fetches the transcript directly; the page polls this until the result is ready.
export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const { user, active } = await getMember();
  if (!user || !active) return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  const admin = supabaseAdmin();
  const { data: vi } = await admin.from('video_interviews').select('*').eq('id', params.id).eq('user_id', user.id).single();
  if (!vi) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const key = process.env.TAVUS_API_KEY!;

  if (vi.status === 'active') {
    await fetch(`https://tavusapi.com/v2/conversations/${vi.conversation_id}/end`, { method: 'POST', headers: { 'x-api-key': key } }).catch(() => {});
    await admin.from('video_interviews').update({ status: 'ended' }).eq('id', vi.id);
  }
  if (vi.status === 'scored' && vi.session_id) {
    const { data: s } = await admin.from('practice_sessions').select('*').eq('id', vi.session_id).single();
    return NextResponse.json({ ready: true, feedback: s?.feedback, session: s });
  }
  // Pull the transcript ourselves if it's available
  const r = await fetch(`https://tavusapi.com/v2/conversations/${vi.conversation_id}?verbose=true`, { headers: { 'x-api-key': key } });
  const j: any = await r.json().catch(() => ({}));
  const ev = (j.events || []).find((e: any) => e.event_type === 'application.transcription_ready');
  if (!ev) return NextResponse.json({ ready: false });
  const { data: again } = await admin.from('video_interviews').select('status,session_id').eq('id', vi.id).single();
  if (again?.status === 'scored') return NextResponse.json({ ready: false });
  const qa = transcriptToQA(ev.properties?.transcript || []);
  if (!qa.length) return NextResponse.json({ ready: true, error: 'No answers were captured in this interview.' });
  const out = await scoreInterview(user.id, { type: vi.interview_type, company: vi.company, role: vi.role, qa, jobId: vi.job_id, kind: 'video' });
  await admin.from('video_interviews').update({ status: 'scored', session_id: out.session?.id }).eq('id', vi.id);
  return NextResponse.json({ ready: true, ...out });
}
