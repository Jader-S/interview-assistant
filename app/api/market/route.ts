import { NextRequest, NextResponse } from 'next/server';
import { getDb, getMarketTrends, generateMockData } from '@/lib/market';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const keyword = searchParams.get('keyword') || 'Python';
  const days = parseInt(searchParams.get('days') || '30', 10);

  // 检查是否有数据，没有则初始化mock
  const db = getDb();
  const count = (db.prepare('SELECT COUNT(*) as cnt FROM market_trends').get() as { cnt: number }).cnt;
  if (count === 0) {
    generateMockData(30, 15);
  }

  const trends = getMarketTrends(keyword, days);
  return NextResponse.json({ keyword, days, trends });
}
