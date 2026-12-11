import { NextResponse } from 'next/server';
import { askJSON, requirePaidMember, clip } from '@/lib/ai';
import { supabaseAdmin } from '@/lib/supabase/server';
import { DIMS, normalize, totalScore, gates } from '@/lib/scoring';

// Scores a master story on 9 dimensions and saves it as a draft.
// The score is computed here on the server, so users can't edit their way to "final".
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { user } = g.member;
  const b = await req.json();
  const body = clip(b.body, 15000).trim();
  if (body.split(/\s+/).length < 40) return NextResponse.json({ error: 'Story is too short' }, { status: 400 });

  try {
    const v: any = await askJSON(`You are a rigorous behavioral-interview coach for senior leaders. Score this master story on 9 dimensions, each 0 to 4.
Scale: 0 Missing, 1 Weak (vague or thin), 2 Partial (key details missing), 3 Strong (clear, specific, credible), 4 Excellent (detailed and fully satisfies the dimension). Be strict; give 4 only for detailed, specific evidence.
Dimensions:
${DIMS.map((d) => `- ${d.key}: ${d.name}. ${d.desc}`).join('\n')}
Title: ${clip(b.title, 200)}
Story:
"""${body}"""
JSON shape: {"summary":"two sentences: biggest strength and biggest gap","ratings":{${DIMS.map((d) => `"${d.key}":{"score":0,"evidence":"short exact quote or empty","improve":"one specific suggestion"}`).join(',')}}}`);

    const ratings = normalize(v.ratings);
    const score = totalScore(ratings);
    const admin = supabaseAdmin();
    const row = { user_id: user.id, title: clip(b.title, 200) || 'Untitled story', body, score, ratings, summary: clip(v.summary, 600), is_final: false };
    const q = b.id
      ? admin.from('stories').update(row).eq('id', b.id).eq('user_id', user.id).select().single()
      : admin.from('stories').insert(row).select().single();
    const { data: story, error } = await q;
    if (error) throw error;
    return NextResponse.json({ story, gates: gates(ratings, score) });
  } catch {
    return NextResponse.json({ error: 'AI request failed, try again' }, { status: 502 });
  }
}
