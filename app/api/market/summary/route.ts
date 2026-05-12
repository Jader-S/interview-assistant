import { NextRequest, NextResponse } from 'next/server';
import { getMarketSummary } from '@/lib/market';

export async function GET(req: NextRequest) {
  const summary = getMarketSummary();
  return NextResponse.json(summary);
}
