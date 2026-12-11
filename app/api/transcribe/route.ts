import { NextResponse } from 'next/server';
import { requirePaidMember } from '@/lib/ai';

export const maxDuration = 300;

// Turns an uploaded recording (already in the private "recordings" bucket) into a transcript.
// Claude can't listen to audio, so this uses Deepgram; set DEEPGRAM_API_KEY to enable it.
export async function POST(req: Request) {
  const g = await requirePaidMember();
  if (g.error) return g.error;
  const { sb, user } = g.member;
  if (!process.env.DEEPGRAM_API_KEY) return NextResponse.json({ error: 'Transcription is not set up. Paste a transcript instead.' }, { status: 501 });

  const { path } = await req.json();
  if (typeof path !== 'string' || !path.startsWith(user.id + '/')) return NextResponse.json({ error: 'Bad file' }, { status: 400 });
  const { data: signed } = await sb.storage.from('recordings').createSignedUrl(path, 600);
  if (!signed?.signedUrl) return NextResponse.json({ error: 'File not found' }, { status: 404 });

  const r = await fetch('https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&diarize=true&paragraphs=true', {
    method: 'POST',
    headers: { Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ url: signed.signedUrl }),
  });
  if (!r.ok) return NextResponse.json({ error: 'Transcription failed' }, { status: 502 });
  const j: any = await r.json();
  const alt = j?.results?.channels?.[0]?.alternatives?.[0];
  const paras = alt?.paragraphs?.paragraphs as any[] | undefined;
  const transcript = paras?.length
    ? paras.map((p) => `Speaker ${Number(p.speaker) + 1}: ${p.sentences.map((s: any) => s.text).join(' ')}`).join('\n')
    : alt?.transcript || '';
  const seconds = Number(j?.metadata?.duration) || 0;
  return NextResponse.json({ transcript, seconds });
}
