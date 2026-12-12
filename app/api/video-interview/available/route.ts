import { NextResponse } from 'next/server';
export const dynamic = 'force-dynamic';
// Tells the mock-interview page whether the realistic video interviewer is set up.
export async function GET() {
  return NextResponse.json({ available: !!(process.env.TAVUS_API_KEY && (process.env.TAVUS_REPLICA_ID || process.env.TAVUS_PERSONA_ID)) });
}
