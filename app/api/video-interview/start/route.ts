import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { supabaseAdmin } from '@/lib/supabase/server';
import { siteUrl } from '@/lib/stripe';

// Starts a live video interview with a realistic AI interviewer (Tavus Conversational Video Interface).
// The interviewer is a stock or custom "replica" set in TAVUS_REPLICA_ID / TAVUS_PERSONA_ID.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  if (!process.env.TAVUS_API_KEY) return NextResponse.json({ error: 'The video interviewer is not set up' }, { status: 501 });
  const b = await req.json();
  const co = clip(b.company, 120) || 'the company', role = clip(b.role, 160) || 'the role', type = clip(b.type, 60) || 'Hiring manager';
  const n = Math.min(10, Math.max(3, Number(b.count) || 6));

  try {
    // Plan the interview first, so the video interviewer follows a real structure
    const plan: any = await askJSON(`Plan a realistic ${type} interview at ${co} for "${role}". ${b.up ? 'Include 1-2 questions that test readiness for one level above the role.' : ''}
JSON shape: {"interviewer":"a made-up first name and job title at ${co}","greeting":"1-2 sentence opening","questions":["${n} questions in the order a real interviewer would ask them"]}`, { maxTokens: 1500 });

    const context = `You are ${plan.interviewer}, conducting a ${type} interview at ${co} for the role "${role}". This is a realistic practice interview.
Ask these questions one at a time, in this order, waiting for the candidate to finish each answer:
${(plan.questions || []).map((q: string, i: number) => `${i + 1}. ${q}`).join('\n')}
After an answer that is vague (no numbers, unclear personal role, no result), ask one short follow-up before moving on. Never give feedback, scores or hints during the interview. Keep your turns brief and natural, like a real interviewer. After the last question, thank the candidate, say the team will be in touch, and end the interview.`;

    const body: any = {
      conversation_name: `Offerpath mock ${type}: ${role} at ${co}`.slice(0, 120),
      conversational_context: context,
      custom_greeting: plan.greeting || `Hi, thanks for joining. Let's get started.`,
      callback_url: `${siteUrl()}/api/video-interview/callback?secret=${encodeURIComponent(process.env.CRON_SECRET || '')}`,
      properties: { max_call_duration: Math.min(3600, 300 + n * 240), participant_left_timeout: 30, participant_absent_timeout: 120 },
    };
    if (process.env.TAVUS_REPLICA_ID) body.replica_id = process.env.TAVUS_REPLICA_ID;
    if (process.env.TAVUS_PERSONA_ID) body.persona_id = process.env.TAVUS_PERSONA_ID;

    const r = await fetch('https://tavusapi.com/v2/conversations', {
      method: 'POST', headers: { 'x-api-key': process.env.TAVUS_API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok || !j.conversation_url) return NextResponse.json({ error: j.message || 'Could not start the video interview' }, { status: 502 });

    const { data: row } = await supabaseAdmin().from('video_interviews').insert({
      user_id: g.member.user.id, job_id: b.jobId || null, conversation_id: j.conversation_id, conversation_url: j.conversation_url,
      interview_type: type, company: co, role,
    }).select().single();
    return NextResponse.json({ id: row?.id, url: j.conversation_url, interviewer: plan.interviewer, questions: plan.questions });
  } catch {
    return NextResponse.json({ error: 'Could not start the video interview' }, { status: 502 });
  }
}
