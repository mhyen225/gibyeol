// 소개 페이지 그림: 키워드 1, 2, 3과 켜짐/꺼짐 설명
import { COLOR, front, bay, grid, setBay } from "./housing.js?v=1218d";

const $ = (s) => document.querySelector(s);

$("#front").innerHTML = front({ lit: 1, item: 1, mode: "FOCUS" }, { lit: 1, item: 1, mode: "NORMAL" }, "칸 A는 파란 집중 빛, 칸 B는 주황 평상시 빛이 켜진 기별 정면");
// 키워드 아이콘: 조명의 X자 격자 한 칸을 단위로 씀. 살 굵기는 대각선과 칸 사이 모두 4.5 (21 간격 25.5)
const cell = (x, y, s, f) => { const m = s / 2, a = 3.18, k = a; return `<path fill="${f}" d="M${x + a},${y}H${x + s - a}L${x + m},${y + m - k}ZM${x + a},${y + s}H${x + s - a}L${x + m},${y + m + k}ZM${x},${y + a}V${y + s - a}L${x + m - k},${y + m}ZM${x + s},${y + a}V${y + s - a}L${x + m + k},${y + m}Z"/>`; };
const ray = (r) => `<rect x="34" y="0" width="8" height="10" transform="rotate(${r} 38 38)"/>`;
const ICON = {
  // 서로 다른 빛이 켜진 말풍선 두 개
  tell: ["0 0 132 76", `<path d="M0,0H62V46H26L12,60V46H0Z"/>${cell(7.75, 12.5, 21, COLOR.FOCUS)}${cell(33.25, 12.5, 21, COLOR.FOCUS)}<path d="M70,16H132V62H120V76L106,62H70Z"/>${cell(77.75, 28.5, 21, COLOR.NORMAL)}${cell(103.25, 28.5, 21, COLOR.NORMAL)}`],
  // 문을 연 칸에 남은 열쇠
  item: ["0 0 132 76", `<path fill-rule="evenodd" d="M0,0H132V76H0ZM8,8V68H76V8Z"/>${[0, 1].map((j) => cell(80.75, 14.75 + j * 25.5, 21, "var(--color-surface-light)") + cell(106.25, 14.75 + j * 25.5, 21, "var(--color-surface-light)")).join("")}<path fill="${COLOR.NORMAL}" fill-rule="evenodd" d="M16,38a13,13 0 1 0 26,0a13,13 0 1 0 -26,0ZM24,38a5,5 0 1 0 10,0a5,5 0 1 0 -10,0Z"/><path fill="${COLOR.NORMAL}" d="M40,34H70V50H63V42H58V47H51V42H40Z"/>`],
  // 네 가지 빛이 켜지는 격자
  light: ["0 0 76 76", `<rect x="20" y="20" width="36" height="36"/><path fill="${COLOR.NORMAL}" d="M28,24H48L38,34Z"/><path fill="${COLOR.FOCUS}" d="M52,28V48L42,38Z"/><path fill="${COLOR.SLEEP}" d="M28,52H48L38,42Z"/><path fill="${COLOR.REMOTE}" d="M24,28V48L34,38Z"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(ray).join("")}`],
};
document.querySelectorAll("[data-icon]").forEach((e) => { const [vb, d] = ICON[e.dataset.icon]; e.innerHTML = `<svg viewBox="${vb}" aria-hidden="true">${d}</svg>`; });
$("#key").innerHTML = [
  ["NORMAL", 1, "집에 있습니다", "주황, 평상시"], ["FOCUS", 1, "집중하고 있습니다", "파랑, 집중"],
  ["SLEEP", 1, "자고 있습니다", "진한 주황, 취침"], ["NORMAL", 0, "외출 중입니다", "꺼짐"], ["KNOCK", 1, "기별을 보냈습니다", "연두, 두 번 깜빡임"],
].map(([m, lv, t, c]) => `<li>${grid(2, 2, COLOR[m], lv, c)}<p><b>${t}</b><span>${c}</span></p></li>`).join("");

const FALL = "M0,0C130,0 150,64 290,64H0Z";
$("#steps").innerHTML = [
  [{ lit: 1, item: 1, open: 0 }, "M0,0H300V64H0Z", "물건을 넣고 닫습니다", "칸에 빛이 켜집니다."],
  [{ lit: "half", item: 1, open: 1 }, FALL, "나갈 때 문을 엽니다", "빛이 꺼지며 남은 물건이 보입니다."],
  [{ lit: 0, item: 0, open: 1 }, "", "물건을 챙깁니다", "칸이 비어 있습니다."],
  [{ lit: 0, item: 0, open: 0 }, "", "문을 닫고 나갑니다", "앱에 외출 중으로 표시됩니다."],
].map(([s, d, t, p]) => `<li>${bay(s, t)}<div class="bright"><svg viewBox="0 0 300 64" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg></div><p><b>${t}</b>${p}</p></li>`).join("");

// 펌웨어 MODE_LEVEL, REMOTE_LEVEL 값
$("#levels").innerHTML = [
  ["NORMAL", 1, "평상시", "물건을 넣고 닫으면 켜집니다."], ["FOCUS", 1, "집중", "해제할 때까지 켜져 있습니다."],
  ["SLEEP", .55, "취침", "해제할 때까지 낮은 빛으로 켜져 있습니다."], ["REMOTE", .5, "곧 도착", "돌아와 문을 열면 꺼집니다."],
].map(([m, lv, t, p]) => `<div>${grid(4, 6, COLOR[m], lv, `${t} 밝기 ${Math.round(lv * 100)}%`)}<b>${t}</b><div class="num">${Math.round(lv * 100)}%</div><p>${p}</p></div>`).join("");

// 켜짐과 꺼짐: 문과 물건을 직접 움직여 봄
const st = { item: 1, open: 0 };
const CASES = [
  { item: 1, open: 0, t: "켜짐", p: "집에 있습니다" }, { item: 1, open: 1, t: "꺼짐", p: "나갈 준비 중입니다" },
  { item: 0, open: 0, t: "꺼짐", p: "외출 중입니다" }, { item: 0, open: 1, t: "꺼짐", p: "자리를 비웠습니다" },
];
$("#try").innerHTML = front({ lit: 1, item: 1, open: 0 }, { lit: 0, item: 0, open: 0 }, "문과 물건을 움직여 볼 수 있는 기별 정면");
$("#shelf").innerHTML = CASES.map((c, i) => `<button type="button" data-i="${i}">${bay({ ...c, lit: c.t === "켜짐" ? 1 : 0 }, `물건 ${c.item ? "있음" : "없음"}, 문 ${c.open ? "열림" : "닫힘"}`)}<b>물건 ${c.item ? "있음" : "없음"}, 문 ${c.open ? "열림" : "닫힘"}</b><span>${c.t}</span></button>`).join("");
function draw() {
  setBay($("#try"), "A", { item: st.item, open: st.open, lit: st.item && !st.open ? 1 : 0, mode: "NORMAL" });
  const i = CASES.findIndex((c) => c.item === st.item && c.open === st.open);
  $("#now").textContent = CASES[i].p;
  $("#act-door").textContent = st.open ? "문 닫기" : "문 열기";
  $("#act-item").textContent = st.item ? "물건 빼기" : "물건 넣기";
  document.querySelectorAll("#shelf button").forEach((e, k) => e.setAttribute("aria-pressed", k === i));
}
$("#act-door").onclick = () => { st.open = st.open ? 0 : 1; draw(); };
// 문이 닫혀 있으면 먼저 열고 물건을 움직임
$("#act-item").onclick = () => { st.open = 1; st.item = st.item ? 0 : 1; draw(); };
$("#shelf").onclick = (e) => { const b = e.target.closest("button"); if (b) { const c = CASES[b.dataset.i]; st.item = c.item; st.open = c.open; draw(); } };
draw();

// 디자인 시스템: 앱에 나오는 칸의 상태
$("#ds-bays").innerHTML = [
  [{ lit: 1, item: 1, mode: "NORMAL" }, "평상시"], [{ lit: 1, item: 1, mode: "FOCUS" }, "집중"], [{ lit: 1, item: 1, mode: "SLEEP" }, "취침"],
  [{ lit: 0, item: 1, open: 1 }, "나갈 준비 중"], [{ lit: 0, item: 0 }, "외출 중"], [{ lit: 1, item: 0, mode: "REMOTE" }, "곧 도착"],
].map(([s, t]) => `<div>${bay(s, t)}<p class="ds-label">${t}</p></div>`).join("");

// 디자인 시스템: 그리드
const gridFig = (w, h, cols, m) => {
  const col = (w - m * 2 - 20 * (cols - 1)) / cols;
  return `<svg data-cols="${cols}" preserveAspectRatio="none" viewBox="0 0 ${w} ${h}" role="img" aria-label="${cols}컬럼 그리드">${Array.from({ length: cols }, (_, i) => `<rect x="${m + i * (col + 20)}" width="${col}" height="${h}"/>`).join("")}</svg>`;
};
$("#ds-grid").innerHTML = `<div><p class="ds-name">데스크탑 12컬럼</p><p class="ds-label">마진 80px, 거터 20px. 600px부터 1023px까지는 마진 20px</p>${gridFig(1280, 360, 12, 80)}</div>
  <div><p class="ds-name">폰 4컬럼</p><p class="ds-label">599px까지, 마진 20px, 거터 20px</p>${gridFig(375, 480, 4, 20)}</div>`;
