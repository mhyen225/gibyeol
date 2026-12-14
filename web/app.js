// 기별 제어 앱: Supabase 실시간 구독 + 명령 보내기
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = "https://zlmpprnnggwvwbgxskbh.supabase.co";
const SUPABASE_KEY = "sb_publishable_v5ULWZvW6TFYFSeL6nrBYA_bzCTcBKT"; // 공개용 키
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
if (new URLSearchParams(location.search).has("embed")) document.documentElement.classList.add("embed");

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
    case 2: return { chip: "나갈 준비 중", state: "leaving", say: "나갈 준비를 하고 있습니다", since: "부터 준비 중" };
    case 3:
      if (s.ovr === 1) return { chip: "곧 도착", state: "home", lit: on ? "REMOTE" : null, say: "곧 도착합니다", since: "에 나감" };
      return { chip: "외출 중", state: "away", say: "외출 중입니다", since: "에 나감" };
    default: return { chip: "자리 비움", state: "away", say: "자리를 비웠습니다", since: "부터 비어 있음" };
  }
}
const hhmm = (iso) => (iso ? new Date(iso).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false }) : "--:--");

// ---------- 화면 그리기 ----------
function renderCard(el, slot) {
  const s = st.slots[slot];
  const d = describe(s);
  el.dataset.slot = slot;
  if (d.lit) el.dataset.lit = d.lit; else delete el.dataset.lit;
  el.querySelector(".card-slot").textContent = `칸 ${slot}`;
  const chip = el.querySelector(".chip");
  chip.dataset.state = d.state;
  chip.querySelector(".chip-text").textContent = d.chip;
  el.querySelector(".card-time").textContent = hhmm(s?.updated_at);
  el.querySelector(".card-since").textContent = d.since;
}

function render() {
  if (!st.me) return;
  const m = st.slots[mate()], me = st.slots[st.me];
  renderCard($("#card-mate"), mate());
  renderCard($("#card-me"), st.me);

  const power = st.device?.power !== false;
  $("#headline").textContent = power ? `룸메이트는 지금 ${describe(m).say}` : "조명이 꺼져 있습니다";

  const alive = st.device?.bridge_at && Date.now() - new Date(st.device.bridge_at) < ALIVE_MS;
  const conn = $("#conn");
  conn.dataset.on = String(!!alive);
  conn.querySelector("span").textContent = alive ? "조명 연결됨" : "조명 연결 끊김";
  $("#power").setAttribute("aria-pressed", String(power));
  $("#power").disabled = !alive;

  // 내 빛 모드
  document.querySelectorAll("#mode button").forEach((b) => {
    b.setAttribute("aria-checked", String(me?.mode === b.dataset.mode));
    b.disabled = !alive;
  });
  $("#mode-hint").textContent = me?.mode && me.mode !== "NORMAL"
    ? `해제하기 전까지 ${MODE_WORD[me.mode]} 빛이 유지됩니다. 한 번 더 누르면 평상시로 돌아갑니다`
    : me?.q === 1 ? "지금 내 칸이 이 빛으로 켜져 있습니다" : "물건을 칸에 두고 문을 닫으면 이 빛으로 켜집니다";

  // 곧 도착
  const canArrive = alive && me?.q === 3;
  const arrive = $("#arrive");
  arrive.disabled = !canArrive;
  arrive.setAttribute("aria-checked", String(me?.q === 3 && me?.ovr === 1));
  $("#arrive-hint").textContent = me?.q === 3 ? "돌아와 문을 열면 꺼집니다" : "물건을 들고 나가 문이 닫혀 있을 때 쓸 수 있습니다";

  // 기별
  $("#knock").disabled = !alive;
  // 보낸 결과는 잠깐 뜨는 알림으로만 보여 주고, 버튼 아래에는 남기지 않음
  $("#knock-hint").textContent = "";
}

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove("show"), 2600);
}

function pulse(slot) {
  const el = slot === st.me ? $("#card-me") : $("#card-mate");
  el.classList.remove("knocked");
  void el.offsetWidth;
  el.classList.add("knocked");
}

// ---------- 기록 ----------
async function loadLog() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const { data } = await sb.from("events").select("*").gte("at", start.toISOString()).order("id", { ascending: false }).limit(20);
  $("#log").innerHTML = "";
  for (const e of data || []) {
    const who = e.slot === st.me ? "나" : "룸메이트";
    const say = describe({ q: e.q, mode: e.mode, ovr: 0 }).say;
    const li = document.createElement("li");
    li.innerHTML = `<time>${hhmm(e.at)}</time><span></span>`;
    li.querySelector("span").textContent = `${who}, ${say}`;
    $("#log").append(li);
  }
}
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
}
init();
