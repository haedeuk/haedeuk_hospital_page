import 'server-only';

// 공개 화면 조회가 실패하면(DB 휴면·연결 장애 등) 오류 화면 대신 기본 데이터를 반환한다.
// 관리자 화면에는 쓰지 않는다. 저장되지 않은 값을 실제 데이터로 보고 수정할 수 있기 때문이다.
// DB 상태는 /api/cron/keepalive 응답(Vercel Cron 로그)에서 확인한다.
export async function withFallback<T>(query: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await query();
  } catch {
    return fallback();
  }
}
