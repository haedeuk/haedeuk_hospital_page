import 'server-only';

const PHASE_PRODUCTION_BUILD = 'phase-production-build';

// DB 휴면(ENOTFOUND, tenant/user not found)·연결 거부·시간 초과처럼 DB 에 닿지 못한 경우만 해당한다.
// SQL 오류 같은 코드 문제는 숨기지 않는다.
const CONNECTION_ERROR = /ENOTFOUND|tenant\/user .* not found|ECONNREFUSED|ECONNRESET|ETIMEDOUT|Can't reach database|P1001|P1017/i;

export function isConnectionError(error: unknown): boolean {
  const text = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return CONNECTION_ERROR.test(text);
}

// 빌드 중 DB 에 연결하지 못하면 기본 데이터로 공개 페이지를 만든다. 빌드가 실패하지 않고 오류 화면도 남지 않는다.
// 운영 중 ISR 재생성에서는 오류를 그대로 던진다. 그러면 Next.js 가 마지막으로 성공한 페이지를 계속 제공하므로
// 관리자가 숨기거나 바꾼 내용이 기본 데이터로 되돌아가지 않는다.
// 관리자 화면에는 쓰지 않는다.
export async function withFallback<T>(query: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await query();
  } catch (error) {
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD && isConnectionError(error)) return fallback();
    throw error;
  }
}
