import { timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { type NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { DOCTOR_PHOTO_BUCKET, getSupabaseEnv } from '@/lib/supabase/env';

// Supabase 무료 플랜 휴면 방지용. Vercel Cron 이 하루 한 번 호출한다(vercel.json crons).
// 휴면 판단 기준이 공개되어 있지 않아 DB 직접 조회와 API 게이트웨이 경유 조회를 둘 다 한다.
export const dynamic = 'force-dynamic';

type CheckResult = { ok: true } | { ok: false; error: string };

function toResult(settled: PromiseSettledResult<unknown>): CheckResult {
  if (settled.status === 'fulfilled') return { ok: true };
  const { reason } = settled;
  return { ok: false, error: reason instanceof Error ? reason.message : String(reason) };
}

// Prisma → 트랜잭션 풀러 → Postgres
async function pingDatabase() {
  await prisma.$queryRaw`SELECT 1`;
}

// supabase-js → API 게이트웨이 → Storage → Postgres
// 테이블은 Data API 에서 막혀 있으므로(init 마이그레이션 REVOKE) 공개 키로 열 수 있는 Storage 를 조회한다.
// 관리자만 목록을 볼 수 있어 결과는 빈 배열이지만 요청은 끝까지 간다.
async function pingApiGateway() {
  const { url, key } = getSupabaseEnv();
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await supabase.storage.from(DOCTOR_PHOTO_BUCKET).list('', { limit: 1 });
  if (error) throw error;
}

// 응답 시간 차이로 토큰을 추측하지 못하게 고정 시간 비교를 한다.
function isAuthorized(header: string | null): boolean {
  const secret = process.env.CRON_SECRET;
  // 비밀값이 없으면 "Bearer undefined" 로 통과되지 않게 먼저 막는다.
  if (!secret || !header) return false;

  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const [db, api] = (await Promise.allSettled([pingDatabase(), pingApiGateway()])).map(toResult);
  const ok = db.ok && api.ok;

  // 실패는 500 으로 돌려 Vercel 로그(Cron Jobs → View Logs)에 남긴다.
  return NextResponse.json({ ok, db, api, at: new Date().toISOString() }, { status: ok ? 200 : 500 });
}
