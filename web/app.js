// 기별 제어 앱: Supabase 실시간 구독 + 명령 보내기
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { COLOR, front, setBay } from "./housing.js?v=1219o";

const SUPABASE_URL = "https://zlmpprnnggwvwbgxskbh.supabase.co";
const SUPABASE_KEY = "sb_publishable_v5ULWZvW6TFYFSeL6nrBYA_bzCTcBKT"; // 공개용 키
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
if (new URLSearchParams(location.search).has("embed")) document.documentElement.classList.add("embed");

if (new URLSearchParams(location.search).has("grid")) document.documentElement.classList.add("grid-view");
const $ = (s) => document.querySelector(s);
const MODE_WORD = { NORMAL: "평상시", FOCUS: "집중", SLEEP: "취침" };
const ALIVE_MS = 10000;          // 브리지 신호가 이보다 오래되면 연결 끊김

const st = {
  me: localStorage.getItem("gibyeol.me") || (new URLSearchParams(location.search).has("embed") ? "A" : null),
  slots: {},
  device: null,
  myKnock: null,                 // 내가 룸메에게 보낸 마지막 기별
  sent: new Set(),               // 내가 보낸 명령 id
};
const mate = () => (st.me === "A" ? "B" : "A");

// ---------- 상태를 말로 ----------
function describe(s) {
  if (!s || !s.q) return { chip: "확인 중", state: "away", say: "상태를 확인하고 있습니다", since: "" };
  const on = st.device?.power !== false;
  const d = base(s, on);
  // 집중 / 취침은 물건, 문과 관계없이 켜져 있음
  if (on && s.mode !== "NORMAL") d.lit = s.mode;
  return d;
}
function base(s, on) {
  switch (s.q) {
    case 1: {
      const say = { NORMAL: "집에 있습니다", FOCUS: "집중하고 있습니다", SLEEP: "자고 있습니다" }[s.mode];
      return { chip: "재실", state: "home", lit: on ? s.mode : null, say, since: `부터 ${s.mode === "NORMAL" ? "집에" : MODE_WORD[s.mode]}` };
    }
    case 2: return { chip: "나갈 준비 중", state: "leaving", say: "나갈 준비 중입니다", since: "부터 준비 중" };
    case 3:
      if (s.ovr === 1) return { chip: "곧 도착", state: "home", lit: on ? "REMOTE" : null, say: "곧 도착합니다", since: "에 나감" };
      return { chip: "외출 중", state: "away", say: "외출 중입니다", since: "에 나감" };
    default: return { chip: "자리 비움", state: "away", say: "자리를 비웠습니다", since: "부터 비어 있음" };
  }
}
const hhmm = (iso) => (iso ? new Date(iso).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false }) : "--:--");

// ---------- 화면 그리기 ----------
const OFF = { lit: 0, item: 0, open: 0 };
$("#lamp").innerHTML = front(OFF, OFF, "기별 조명의 지금 모습");
// 글이 바뀌면 살짝 올라오며 바뀜
function setText(el, text) {
  if (el.textContent === text) return;
  const first = !el.textContent;
  el.textContent = text;
  if (first) return;
  el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap");
}
function renderSlot(el, slot) {
  const s = st.slots[slot];
  const d = describe(s);
  el.dataset.slot = slot;
  el.querySelector(".who-time").textContent = hhmm(s?.updated_at);
  setText(el.querySelector(".who-since"), d.since);
  // q 1, 2 = 물건 있음 / q 2, 4 = 문 열림
  setBay($("#lamp"), slot, { item: s?.q === 1 || s?.q === 2 ? 1 : 0, open: s?.q === 2 || s?.q === 4, lit: d.lit ? 1 : 0, mode: d.lit });
}

function render() {
  if (!st.me) return;
  const m = st.slots[mate()], me = st.slots[st.me];
  renderSlot($("#who-mate"), mate());
  renderSlot($("#who-me"), st.me);

  const power = st.device?.power !== false;
  setText($("#headline"), power ? `룸메이트는 지금 ${describe(m).say}` : "조명이 꺼져 있습니다");

  const alive = st.device?.bridge_at && Date.now() - new Date(st.device.bridge_at) < ALIVE_MS;
  const conn = $("#conn");
  conn.dataset.on = String(!!alive);
  setText(conn.querySelector("span"), alive ? "조명 연결됨" : "조명 연결 끊김");
  $("#power").setAttribute("aria-checked", String(power));
  $("#power").disabled = !alive;

  // 내 빛 모드
  document.querySelectorAll("#mode button").forEach((b) => {
    b.setAttribute("aria-checked", String(me?.mode === b.dataset.mode));
    b.disabled = !alive;
  });
  setText($("#mode-hint"), me?.mode && me.mode !== "NORMAL"
    ? `해제하기 전까지 ${MODE_WORD[me.mode]} 빛이 유지됩니다. 한 번 더 누르면 평상시로 돌아갑니다`
    : me?.q === 1 ? "지금 내 칸이 이 빛으로 켜져 있습니다" : "물건을 칸에 두고 문을 닫으면 이 빛으로 켜집니다");

  // 곧 도착
  const canArrive = alive && me?.q === 3;
  const arrive = $("#arrive");
  arrive.disabled = !canArrive;
  arrive.setAttribute("aria-checked", String(me?.q === 3 && me?.ovr === 1));
  setText($("#arrive-hint"), me?.q === 3 ? "돌아와 문을 열면 꺼집니다" : "외출 중에 내 칸을 미리 켜 둡니다");

  // 기별
  $("#knock").disabled = !alive;
}

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2600);
}

function pulse(slot) {
  const el = $(`#lamp .bay[data-n="${slot}"]`);
  el.classList.remove("knocked");
  void el.getBoundingClientRect();
  el.classList.add("knocked");
}

// ---------- 기록 ----------
const DAY = 24 * 60;
const inWords = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return [h && `${h}시간`, (m || !h) && `${m}분`].filter(Boolean).join(" "); };

async function loadLog() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const iso = start.toISOString();
  const last = (slot) => sb.from("events").select("*").eq("slot", slot).lt("at", iso).order("id", { ascending: false }).limit(1);
  const [{ data }, a, b] = await Promise.all([
    sb.from("events").select("*").gte("at", iso).order("id", { ascending: false }).limit(1000), last("A"), last("B"),
  ]);
  const events = (data || []).reverse();
  const now = (Date.now() - start) / 60000;
  const build = (slot) => {
    // 자정 전 마지막 상태에서 이어서 시작
    const before = (slot === "A" ? a : b).data?.[0];
    const list = [...(before ? [{ ...before, min: 0 }] : []), ...events.filter((e) => e.slot === slot).map((e) => ({ ...e, min: (new Date(e.at) - start) / 60000 }))];
    return list.map((e, i) => ({
      from: e.min, to: Math.max(list[i + 1]?.min ?? now, e.min),
      lit: e.mode !== "NORMAL" ? e.mode : e.q === 1 ? "NORMAL" : null,
      say: describe({ q: e.q, mode: e.mode, ovr: 0 }).say,
    }));
  };
  day.segs = { A: build("A"), B: build("B") };
  day.now = now;
  const lane = (slot) => `<div class="lane"><h3>${who(slot)}</h3><svg viewBox="0 0 ${DAY} 28" preserveAspectRatio="none" aria-hidden="true">${
    day.segs[slot].map((g) => `<rect x="${g.from}" width="${g.to - g.from}" height="28" ${g.lit ? `style="fill:${COLOR[g.lit]}"` : 'class="dark"'}/>`).join("")}</svg></div>`;
  // 눈금: 30분마다 짧게, 1시간마다 길게, 3시간마다 숫자
  let ticks = "";
  for (let m = 0; m <= DAY; m += 30) ticks += `M${m},30V${m % 180 === 0 ? 0 : m % 60 === 0 ? 12 : 20}`;
  const nums = Array.from({ length: 9 }, (_, i) => `<span class="${i % 2 ? "odd" : ""}" style="left:${i * 12.5}%">${i * 3}</span>`).join("");
  if ($("#tune")?.matches(":active")) return;   // 바늘을 끄는 중에는 다시 그리지 않음
  $("#day").innerHTML = `${lane("A")}<div class="scale"><div class="nums" aria-hidden="true">${nums}</div><svg viewBox="0 0 ${DAY} 30" preserveAspectRatio="none" aria-hidden="true"><path d="${ticks}"/></svg></div>${lane("B")}
    <input type="range" id="tune" min="0" max="${DAY}" step="5" aria-label="기록을 볼 시각"><i class="needle"></i>`;
  tune();
}
const who = (slot) => (slot === st.me ? "나" : "룸메이트");
const day = { segs: { A: [], B: [] }, now: 0, at: null };   // at: 바늘을 옮긴 시각, null이면 지금을 따라감
function tune() {
  const min = Math.min(day.at ?? day.now, day.now);
  const input = $("#tune");
  if (!input) return;
  input.value = min;
  $("#day .needle").style.left = `${(min / DAY) * 100}%`;
  const clock = `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(Math.floor(min % 60)).padStart(2, "0")}`;
  input.setAttribute("aria-valuetext", clock);
  const at = (slot) => day.segs[slot].findLast((g) => g.from <= min)?.say ?? "기록이 없습니다";
  const sum = (slot) => day.segs[slot].reduce((t, g) => t + (g.lit ? g.to - g.from : 0), 0);
  const total = (slot) => (sum(slot) < 1 ? "오늘 켜진 적이 없습니다" : `오늘 ${inWords(sum(slot))} 켜져 있었습니다`);
  $("#readout").innerHTML = `<time>${clock}</time>
    <div><p>룸메이트, ${at(mate())}</p><p>나, ${at(st.me)}</p></div>
    <div><p>룸메이트 빛은 ${total(mate())}</p><p>내 빛은 ${total(st.me)}</p></div>`;
}
$("#day").addEventListener("input", (e) => {
  const v = +e.target.value;
  day.at = v >= day.now ? null : v;
  tune();
});
let logTimer;
const loadLogSoon = () => { clearTimeout(logTimer); logTimer = setTimeout(loadLog, 400); };

// ---------- 명령 ----------
async function send(cmd, slot = null, arg = null) {
  const { data, error } = await sb.from("commands").insert({ cmd, slot, arg, sender: st.me }).select("id").single();
  if (error) { toast("보내지 못했습니다. 연결을 확인해 주십시오"); return; }
  st.sent.add(data.id);
}

$("#mode").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-mode]");
  if (!b || b.disabled) return;
  // 켜져 있는 집중/취침을 한 번 더 누르면 해제 → 평상시
  const on = b.getAttribute("aria-checked") === "true";
  send("MODE", st.me, on && b.dataset.mode !== "NORMAL" ? "NORMAL" : b.dataset.mode);
});
$("#arrive").addEventListener("click", () => {
  const on = $("#arrive").getAttribute("aria-checked") !== "true";
  send("OVR", st.me, on ? "ON" : "OFF");
});
$("#knock").addEventListener("click", async () => {
  await send("KNOCK", mate());
  st.myKnock = { status: "queued" };
  render();
  toast("룸메이트에게 기별을 보냈습니다");
});
$("#power").addEventListener("click", () => {
  send("POWER", null, st.device?.power === false ? "ON" : "OFF");
});

// ---------- 내 칸 고르기 ----------
function showHome() {
  $("#pick").hidden = !!st.me;
  $("#home").hidden = !st.me;
  $("#foot").hidden = !st.me || document.documentElement.classList.contains("embed");
  render();
  if (st.me) { loadLog(); loadMyKnock(); }
}
document.querySelectorAll("[data-pick]").forEach((b) =>
  b.addEventListener("click", () => {
    st.me = b.dataset.pick;
    localStorage.setItem("gibyeol.me", st.me);
    showHome();
  }));
$("#switch-slot").addEventListener("click", () => {
  st.me = null;
  localStorage.removeItem("gibyeol.me");
  showHome();
});

async function loadMyKnock() {
  const { data } = await sb.from("knocks").select("*").eq("from_slot", st.me).order("id", { ascending: false }).limit(1);
  st.myKnock = data?.[0] || null;
  render();
}

// ---------- 시작 ----------
async function init() {
  $("#date").textContent = new Date().toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" });
  const [{ data: slots }, { data: dev }] = await Promise.all([
    sb.from("slots").select("*"),
    sb.from("device").select("*").eq("id", 1).single(),
  ]);
  for (const s of slots || []) st.slots[s.slot] = s;
  st.device = dev;
  showHome();

  sb.channel("gibyeol")
    .on("postgres_changes", { event: "*", schema: "public", table: "slots" }, ({ new: s }) => {
      st.slots[s.slot] = s; render(); loadLogSoon();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "device" }, ({ new: d }) => {
      st.device = d; render();
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "knocks" }, ({ new: k }) => {
      if (k.from_slot === st.me && k.to_slot === mate()) { st.myKnock = k; render(); }
      if (k.status === "delivered") {
        pulse(k.to_slot);
        if (k.to_slot === st.me) toast("룸메이트가 기별을 보냈습니다");
      }
    })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "commands" }, ({ new: c }) => {
      if (st.sent.has(c.id) && c.status === "error") toast("지금 상태에서는 할 수 없습니다");
    })
    .subscribe();

  setInterval(render, 2000);   // 연결 상태 표시 갱신
  setInterval(() => { if (st.me) loadLog(); }, 60000);   // 기록 띠를 지금까지 늘림
}
init();
