import { NextResponse } from 'next/server';
import { runFeed } from '@/lib/jobfeed';

export const maxDuration = 300;

// Runs every 10 minutes (vercel.json): new postings at watched companies and saved searches become alerts.
export async function GET(req: Request) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try { return NextResponse.json(await runFeed()); }
  catch { return NextResponse.json({ error: 'Feed run failed' }, { status: 500 }); }
}
