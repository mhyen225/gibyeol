// 하우징 정면을 SVG로 그린다: 키워드 1, 2, 3과 켜짐/꺼짐 설명
// 좌표는 정면 렌더링(detail2)에서 잰 값. 전체 폭 809 = 228.6mm
const C = 41.7, COLS = 7, ROWS = 6;
const COLOR = { NORMAL: "var(--color-mode-normal)", FOCUS: "var(--color-mode-focus)", SLEEP: "var(--color-mode-sleep)", REMOTE: "var(--color-glow)", KNOCK: "var(--color-knock)" };

// X자 격자 구멍: 한 셀에 삼각형 네 개
function holes(x0, y0, cols, rows, cw = C, ch = 39.7) {
  let d = "";
  const a = 3.5, k = 5;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = x0 + i * cw, y = y0 + j * ch, r = x + cw, b = y + ch, mx = x + cw / 2, my = y + ch / 2;
    d += `M${x+a+k},${y+a}H${r-a-k}L${mx},${my-k}Z M${x+a+k},${b-a}H${r-a-k}L${mx},${my+k}Z `
       + `M${x+a},${y+a+k}V${b-a-k}L${mx-k},${my}Z M${r-a},${y+a+k}V${b-a-k}L${mx+k},${my}Z `;
  }
  return d;
}
const doorPath = (x, lx) => `M${x},106H${x+364}V358H${x}Z ${holes(lx, 114, COLS, ROWS)}`;
const DOOR = {
  A: { x: 49, d: doorPath(49, 83), handle: 57, open: 300 },
  B: { x: 400, d: doorPath(400, 438), handle: 742, open: -300 },
};

// 칸 안: 어두운 내부, 켜졌을 때의 빛, 천장 LED, 물건(손 렌더링에 나온 납작하고 둥근 개체)
function inside(n, s) {
  const x = n === "A" ? 49 : 407, cx = x + 178;
  return `<g class="bay" data-n="${n}" data-lit="${s.lit}" data-item="${s.item}">
    <rect class="f-dark" x="${x}" y="106" width="357" height="252"/>
    <g class="lit"><rect x="${x}" y="106" width="357" height="252" style="fill:${COLOR[s.mode || "NORMAL"]}"/>
      <rect class="f-led" x="${cx-64}" y="106" width="128" height="14"/></g>
    <g class="thing"><path class="f-item" d="M${cx-110},306C${cx-110},274 ${cx-72},258 ${cx},258S${cx+110},274 ${cx+110},306S${cx+76},358 ${cx},358S${cx-110},338 ${cx-110},306Z"/></g></g>`;
}
const door = (n, open) => `<g class="door" data-door="${n}" style="transform:translateX(${open ? DOOR[n].open : 0}px)">
  <path class="f-panel" fill-rule="evenodd" d="${DOOR[n].d}"/><rect class="f-edge" x="${DOOR[n].handle}" y="212" width="15" height="54"/></g>`;

const corner = (x, y, sx, sy) => `<path class="f-edge" transform="translate(${x},${y}) scale(${sx},${sy})" d="M0,0H18C18,4 15,6 12,6C12,10 10,12 6,12C6,15 4,18 0,18Z"/>`;
function front(A, B, label) {
  return `<svg viewBox="0 0 809 585" role="img" aria-label="${label}">
    <path class="f-wood" d="M29,18H781V503H777V585H728V560L743,541L728,522H700L688,543L632,522L440,549L405,514L370,549L178,522L123,543L110,522H82L67,541L82,560V585H33V503H29Z"/>
    <rect class="f-panel" width="809" height="18"/><rect class="f-edge" x="29" y="18" width="752" height="4"/>
    <rect class="f-panel" x="47" y="26" width="717" height="66"/><rect class="f-panel" x="47" y="364" width="717" height="118"/>
    ${[[51,30,1,1],[760,30,-1,1],[51,88,1,-1],[760,88,-1,-1],[51,368,1,1],[760,368,-1,1],[51,478,1,-1],[760,478,-1,-1]].map((c) => corner(...c)).join("")}
    <rect class="f-edge" x="29" y="487" width="752" height="3"/>
    ${inside("A", A)}${inside("B", B)}<rect class="f-wood" x="400" y="106" width="13" height="252"/>
    <svg x="49" y="106" width="715" height="252" viewBox="49 106 715 252" overflow="hidden">${door("B", B.open)}${door("A", A.open)}</svg>
  </svg>`;
}
// 칸 A만 잘라서 보기
const bay = (s, label) => `<svg viewBox="29 92 384 280" role="img" aria-label="${label}">
  <rect class="f-wood" x="29" y="92" width="384" height="280"/>${inside("A", s)}
  <svg x="49" y="106" width="364" height="252" viewBox="49 106 364 252" overflow="hidden">${door("A", s.open)}</svg></svg>`;

// 격자 조각: lv 만큼 아래에서부터 빛이 참
const grid = (cols, rows, color, lv, label) => {
  const w = cols * C + 16, h = rows * C + 16, inner = rows * C;
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><rect class="f-dark" x="8" y="8" width="${w-16}" height="${h-16}"/>
    <rect x="8" y="${8 + inner * (1 - lv)}" width="${w-16}" height="${inner * lv}" style="fill:${color}"/>
    <path class="f-panel" fill-rule="evenodd" d="M0,0H${w}V${h}H0Z ${holes(8, 8, cols, rows, C, C)}"/></svg>`;
};
const $ = (s) => document.querySelector(s);

$("#front").innerHTML = front({ lit: 1, item: 1, mode: "FOCUS" }, { lit: 1, item: 1, mode: "NORMAL" }, "칸 A는 파란 집중 빛, 칸 B는 주황 평상시 빛이 켜진 기별 정면");
$("#key").innerHTML = [
  ["NORMAL", 1, "집에 있습니다", "주황, 평상시"], ["FOCUS", 1, "집중하고 있습니다", "파랑, 집중"],
  ["SLEEP", 1, "자고 있습니다", "진한 주황, 취침"], ["NORMAL", 0, "외출 중입니다", "꺼짐"], ["KNOCK", 1, "기별을 보냈습니다", "연두, 두 번 깜빡임"],
].map(([m, lv, t, c]) => `<li>${grid(2, 2, COLOR[m], lv, c)}<p><b>${t}</b><span>${c}</span></p></li>`).join("");

const FALL = "M0,0C30,0 45,64 90,64H0Z";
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
  { item: 1, open: 0, t: "켜짐", p: "집에 있습니다" }, { item: 1, open: 1, t: "꺼짐", p: "나갈 준비를 하고 있습니다" },
  { item: 0, open: 0, t: "꺼짐", p: "외출 중입니다" }, { item: 0, open: 1, t: "꺼짐", p: "자리를 비웠습니다" },
];
$("#try").innerHTML = front({ lit: 1, item: 1, open: 0 }, { lit: 0, item: 0, open: 0 }, "문과 물건을 움직여 볼 수 있는 기별 정면");
$("#shelf").innerHTML = CASES.map((c, i) => `<button type="button" data-i="${i}">${bay({ ...c, lit: c.t === "켜짐" ? 1 : 0 }, `물건 ${c.item ? "있음" : "없음"}, 문 ${c.open ? "열림" : "닫힘"}`)}<b>물건 ${c.item ? "있음" : "없음"}, 문 ${c.open ? "열림" : "닫힘"}</b><span>${c.t}</span></button>`).join("");
function draw() {
  const b = $('#try .bay[data-n="A"]');
  b.dataset.item = st.item; b.dataset.lit = st.item && !st.open ? 1 : 0;
  $('#try [data-door="A"]').style.transform = `translateX(${st.open ? DOOR.A.open : 0}px)`;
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
