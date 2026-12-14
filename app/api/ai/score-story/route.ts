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
Also name the story and map it to interview questions${g.member.profile?.function_group ? ` for ${g.member.profile.function_group} roles` : ''}. List 8 questions, strongest fits first.
JSON shape: {"title":"short memorable story title, 3-7 words","alt_titles":["2 other options"],"themes":["3-5 competencies it shows"],"answers":[{"q":"an interview question this story answers well","fit":"Strong|Good","tweak":"what to emphasize for this question, one sentence"}],"summary":"two sentences: biggest strength and biggest gap","ratings":{${DIMS.map((d) => `"${d.key}":{"score":0,"evidence":"short exact quote or empty","improve":"one specific suggestion"}`).join(',')}}}`);

    const ratings = normalize(v.ratings);
    const score = totalScore(ratings);
    const admin = supabaseAdmin();
    const fit = { title: clip(v.title, 120), alt_titles: (v.alt_titles || []).slice(0, 3).map((t: any) => clip(t, 120)), themes: (v.themes || []).slice(0, 6).map((t: any) => clip(t, 60)),
      answers: (v.answers || []).slice(0, 10).map((a: any) => ({ q: clip(a.q, 300), fit: a.fit === 'Strong' ? 'Strong' : 'Good', tweak: clip(a.tweak, 300) })) };
    const row = { user_id: user.id, title: clip(b.title, 200) || fit.title || 'Untitled story', body, score, ratings, summary: clip(v.summary, 600), is_final: false, fit };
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
