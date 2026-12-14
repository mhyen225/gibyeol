-- 기별: 공개 키(anon)에 테이블 사용 권한 주기
-- 새 Supabase 프로젝트는 이 권한을 자동으로 주지 않아서 따로 실행해야 함
grant usage on schema public to anon, authenticated;
grant select, insert, update on slots, device, commands, knocks, events to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
