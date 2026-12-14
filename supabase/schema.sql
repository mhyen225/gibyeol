-- 기별: Supabase 테이블
-- Supabase 대시보드 → SQL Editor → New query → 전체 붙여 넣고 Run
-- 여러 번 실행해도 안전함 (이미 있으면 건너뜀)

-- 1. 칸 상태 (아두이노 → 브리지 → 여기 → 앱)
create table if not exists slots (
  slot        text primary key check (slot in ('A','B')),
  q           int  not null default 0,          -- 사분면 1~4
  item        boolean not null default false,   -- 물건 있음
  door        boolean not null default false,   -- 문 닫힘
  mode        text not null default 'NORMAL' check (mode in ('NORMAL','FOCUS','SLEEP')),
  ovr         int  not null default 0,          -- 0 없음, 1 곧 도착 켜짐, 2 꺼짐
  updated_at  timestamptz not null default now()
);
insert into slots (slot) values ('A'), ('B') on conflict do nothing;

-- 2. 조명 전체 상태 + 브리지 연결 확인
create table if not exists device (
  id          int primary key default 1 check (id = 1),
  power       boolean not null default true,
  bridge_at   timestamptz                         -- 브리지가 3초마다 갱신. 오래되면 "연결 끊김"
);
insert into device (id) values (1) on conflict do nothing;

-- 3. 앱 → 조명 명령 (앱이 넣고, 브리지가 꺼내서 아두이노로 보냄)
create table if not exists commands (
  id          bigint generated always as identity primary key,
  cmd         text not null check (cmd in ('MODE','OVR','KNOCK','POWER','STATUS')),
  slot        text check (slot in ('A','B')),
  arg         text check (arg in ('NORMAL','FOCUS','SLEEP','ON','OFF')),
  sender      text check (sender in ('A','B')),     -- 누가 보냈는지 (똑똑 기록용)
  status      text not null default 'pending' check (status in ('pending','done','error')),
  result      text,
  created_at  timestamptz not null default now(),
  done_at     timestamptz
);

-- 4. 똑똑 기록 (대기 중 → 전달됨)
create table if not exists knocks (
  id            bigint generated always as identity primary key,
  from_slot     text check (from_slot in ('A','B')),
  to_slot       text not null check (to_slot in ('A','B')),
  status        text not null default 'queued' check (status in ('queued','delivered')),
  created_at    timestamptz not null default now(),
  delivered_at  timestamptz
);

-- 5. 상태 변화 기록 (사분면이 바뀔 때마다 한 줄)
create table if not exists events (
  id     bigint generated always as identity primary key,
  slot   text not null,
  q      int  not null,
  mode   text not null,
  at     timestamptz not null default now()
);

-- 접근 권한: 수업 시연용으로 publishable key로 읽고 쓸 수 있게 열어 둠
alter table slots    enable row level security;
alter table device   enable row level security;
alter table commands enable row level security;
alter table knocks   enable row level security;
alter table events   enable row level security;

do $$
declare t text;
begin
  foreach t in array array['slots','device','commands','knocks','events'] loop
    execute format('drop policy if exists demo_all on %I', t);
    execute format('create policy demo_all on %I for all to anon, authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- 실시간: 이 테이블이 바뀌면 앱에 바로 알림
do $$
declare t text;
begin
  foreach t in array array['slots','device','commands','knocks'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;
-- 기별: 공개 키(anon)에 테이블 사용 권한 주기
-- 새 Supabase 프로젝트는 이 권한을 자동으로 주지 않아서 따로 실행해야 함
grant usage on schema public to anon, authenticated;
grant select, insert, update on slots, device, commands, knocks, events to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
