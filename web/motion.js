// 스크롤 인터랙션: 등장, 사진 열림, 히어로 시차, 읽기 선, 현재 섹션 표시
const root = document.documentElement;
const on = root.classList.contains("motion");
let reveal = () => {};

if (on) {
  const TEXT = [
    ".hero-concept", ".hero-name", ".hero-body",
    ".block-title", ".block-lead", ".sec h3.title", ".lead", ".kw-num", ".kw-icon",
    ".k1-key > li", ".steps > li", ".levels > *", ".scenes h3", ".scenes p", ".step-text", ".making-title", ".sub-title",
    ".spec dt", ".spec dd", ".try", ".shelf", ".note", ".qr-row",
    ".swatches > div", ".spaces > div", ".ds-group", ".type-row", "#system .ds-name"
  ].join(",");
  const IMG = ".photo:not(.photo--hero), .shot";
  const STILL = "#hardware, #software";   // 이 두 섹션 사진은 움직임 없이 바로 보임

  const items = new Set();
  document.querySelectorAll(TEXT).forEach((e) => { if (!e.closest(".site footer")) { e.classList.add("rv"); items.add(e); } });
  document.querySelectorAll(IMG).forEach((e) => { if (!e.closest(STILL)) { e.classList.add("rv-img"); items.add(e); } });

  // 같은 부모 안에서 차례로 (최대 0.48초)
  const count = new Map();
  for (const e of items) {
    const p = e.parentElement;
    const n = count.get(p) || 0;
    count.set(p, n + 1);
    e.style.setProperty("--d", Math.min(n * 80, 480) + "ms");
  }

  // 화면 아래 10% 선을 넘으면 보이고, 다시 화면 아래로 내려가면 숨김 → 올라갔다 내려와도 또 나타남
  // (이미 위로 지나간 것은 보이는 채로 두어서 메뉴로 건너뛰어도 비지 않음)
  let pending = [...items];
  let ready = false;
  reveal = () => {
    if (!ready) return;
    const line = innerHeight * 0.9, below = innerHeight + 40;
    for (const e of pending) {
      const top = e.getBoundingClientRect().top;
      if (top < line) e.classList.add("in");
      else if (top > below) e.classList.remove("in");
    }
  };
  // 첫 화면은 사진·글꼴이 다 자리 잡은 뒤에 판단 (일찍 재면 키워드 칸이 화면 안으로 잘못 잡힘)
  document.querySelectorAll(".hero .rv").forEach((e) => e.classList.add("in"));   // 첫 화면 글은 바로
  pending = pending.filter((e) => !e.closest(".hero"));
  const first = () => requestAnimationFrame(() => requestAnimationFrame(() => { ready = true; reveal(); }));
  if (document.readyState === "complete") first(); else addEventListener("load", first, { once: true });
}

// 히어로 시차 + 읽기 선
const heroImg = document.querySelector(".hero .photo img");
const bar = document.createElement("div");
bar.className = "read-bar";
document.body.append(bar);
let ticking = false;
const frame = () => {
  ticking = false;
  reveal();
  const y = scrollY;
  const max = root.scrollHeight - innerHeight;
  bar.style.setProperty("--read", max > 0 ? (y / max).toFixed(4) : 0);
  if (on && heroImg && y < innerHeight * 1.5) heroImg.style.setProperty("--par", (y * 0.12).toFixed(1) + "px");
};
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
addEventListener("resize", frame);
frame();

// 첫 화면 스크롤 안내: 조금 내리면 사라짐, 맨 위로 돌아오면 다시
const cue = document.querySelector(".scroll-cue");
if (cue) {
  const t = () => cue.classList.toggle("gone", scrollY > 60);
  addEventListener("scroll", t, { passive: true }); t();
}

// 상단 메뉴에 지금 보는 섹션 표시
const links = [...document.querySelectorAll(".jump a[href^='#']")];
const targets = links.map((a) => document.querySelector(a.getAttribute("href"))).filter(Boolean);
const spy = new IntersectionObserver((list) => {
  for (const x of list) if (x.isIntersecting) {
    links.forEach((a) => a.classList.toggle("is-on", a.getAttribute("href") === "#" + x.target.id));
  }
}, { rootMargin: "-45% 0px -50% 0px" });
targets.forEach((t) => spy.observe(t));
