import { NextResponse } from 'next/server';

// This API route simply echoes the payload back to the client
// In production, you can pipe the data to Google Sheets, Notion, or HubSpot
export async function POST(req: Request) {
  try {
    const body = await req.json();
    console.log('Audit submitted:', body);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Submission error', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}