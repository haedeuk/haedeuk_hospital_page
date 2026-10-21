-- Supabase 보안 경고 해소
--   0028 Public Can Execute SECURITY DEFINER Function
--   0029 Signed-In Users Can Execute SECURITY DEFINER Function
--
-- public 스키마의 함수는 Data API(/rest/v1/rpc/is_admin)로 누구나 부를 수 있고,
-- Supabase 는 public 함수에 anon·authenticated 실행 권한을 따로 준다.
-- 그래서 Data API 가 노출하지 않는 private 스키마로 옮긴다.
-- 스토리지 정책은 authenticated 역할로 평가되므로 그 실행 권한만 남긴다.
-- 정책은 함수를 이름이 아닌 OID 로 기억하므로 옮겨도 그대로 동작한다.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;

ALTER FUNCTION public.is_admin() SET SCHEMA private;

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
