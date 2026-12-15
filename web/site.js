// 소개 페이지: 토큰 견본을 실제 CSS 변수에서 그리고, 제어 앱 QR을 만든다
import QRCode from "https://esm.sh/qrcode@1.5.4";

const REPO_URL = "https://github.com/mhyen225/gibyeol";

const css = getComputedStyle(document.documentElement);
const val = (t) => css.getPropertyValue(`--${t}`).trim();
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

if (new URLSearchParams(location.search).has("grid")) document.documentElement.classList.add("grid-view");
if (new URLSearchParams(location.search).has("nofillet")) document.documentElement.classList.add("no-fillet");
// 색 견본: 변수 값을 그대로 칠함
function hexOf(color) {
  const c = document.createElement("canvas").getContext("2d");
  c.fillStyle = color;
  return c.fillStyle.toUpperCase();
}
document.querySelectorAll(".swatches").forEach((box) => {
  // data-tokens="토큰:이름 토큰:이름" (이름에 띄어쓰기가 있을 수 있어 토큰 기준으로 나눔)
  const parts = box.dataset.tokens.match(/[a-z0-9-]+:[^:]+?(?=\s+[a-z0-9-]+:|$)/g) || [];
  for (const part of parts) {
    const [t, role] = part.split(":");
    const item = el("div");
    const chip = el("div", "sw-chip");
    chip.style.background = `var(--${t})`;
    const probe = document.createElement("span");
    probe.style.color = `var(--${t})`;
    document.body.append(probe);
    const hex = hexOf(getComputedStyle(probe).color);
    probe.remove();
    item.append(chip, el("p", "sw-hex", hex), el("p", "sw-role", role.trim()));
    box.append(item);
  }
});

// 간격
document.querySelectorAll(".spaces").forEach((box) => {
  for (const t of box.dataset.tokens.split(" ")) {
    const row = el("div", "sp-row");
    const bar = el("div", "sp-bar");
    bar.style.width = `var(--${t})`;
    row.append(el("span", null, val(t)), bar);
    box.append(row);
  }
});

// QR: 어디서 열든 항상 배포된 제어 앱 주소 (내 컴퓨터 주소는 폰에서 안 열림)
const appUrl = "https://mhyen225.github.io/gibyeol/app.html";
document.getElementById("app-url").textContent = appUrl;
QRCode.toString(appUrl, { type: "svg", margin: 0, color: { dark: val("color-ink") || "#2A1C13", light: "#0000" } })
  .then((svg) => { document.getElementById("qr").innerHTML = svg; });

const repo = document.getElementById("repo-link"); if (repo) repo.href = REPO_URL;

// 고정 헤더 높이를 재서 북마크 이동 위치에 반영
const topBar = document.querySelector("header");
const setTopH = () => document.documentElement.style.setProperty("--top-h", topBar.offsetHeight + "px");
setTopH(); addEventListener("resize", setTopH);

// 디자인 시스템의 스위치와 키는 직접 눌러 볼 수 있음
document.querySelectorAll("#system [role=switch]").forEach((b) => b.addEventListener("click", () => b.setAttribute("aria-checked", b.getAttribute("aria-checked") !== "true")));
document.querySelectorAll("#system .corners .keys").forEach((g) => g.addEventListener("click", (e) => {
  const k = e.target.closest(".key"); if (!k) return;
  g.querySelectorAll(".key").forEach((x, i) => { x.dataset.mode = ["NORMAL", "FOCUS", "SLEEP"][i]; x.setAttribute("aria-checked", x === k); });
}));
