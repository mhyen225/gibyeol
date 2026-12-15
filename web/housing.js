// 하우징 정면을 SVG로 그리는 부품. 소개 페이지와 제어 앱이 같이 쓴다
// 좌표는 정면 렌더링(detail2)에서 잰 값. 전체 폭 809 = 228.6mm
const C = 41.7, COLS = 7, ROWS = 6;
export const COLOR = { NORMAL: "var(--color-mode-normal)", FOCUS: "var(--color-mode-focus)", SLEEP: "var(--color-mode-sleep)", REMOTE: "var(--color-glow)", KNOCK: "var(--color-knock)" };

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
export const DOOR = {
  A: { x: 49, d: doorPath(49, 83), handle: 57, open: 300 },
  B: { x: 400, d: doorPath(400, 438), handle: 742, open: -300 },
};

// 칸 안: 어두운 내부, 켜졌을 때의 빛, 천장 LED, 물건(손 렌더링에 나온 납작하고 둥근 개체)
function inside(n, s) {
  const x = n === "A" ? 49 : 407, cx = x + 178;
  return `<g class="bay" data-n="${n}" data-lit="${s.lit}" data-item="${s.item}">
    <rect class="f-dark" x="${x}" y="106" width="357" height="252"/>
    <g class="lit"><rect class="glow" x="${x}" y="106" width="357" height="252" style="fill:${COLOR[s.mode || "NORMAL"]}"/>
      <rect class="f-led" x="${cx-64}" y="106" width="128" height="14"/></g>
    <rect class="knock" x="${x}" y="106" width="357" height="252"/>
    <g class="thing"><path class="f-item" d="M${cx-110},306C${cx-110},274 ${cx-72},258 ${cx},258S${cx+110},274 ${cx+110},306S${cx+76},358 ${cx},358S${cx-110},338 ${cx-110},306Z"/></g></g>`;
}
const door = (n, open) => `<g class="door" data-door="${n}" style="transform:translateX(${open ? DOOR[n].open : 0}px)">
  <path class="f-panel" fill-rule="evenodd" d="${DOOR[n].d}"/><rect class="f-edge" x="${DOOR[n].handle}" y="212" width="15" height="54"/></g>`;

const corner = (x, y, sx, sy) => `<path class="f-edge" transform="translate(${x},${y}) scale(${sx},${sy})" d="M0,0H18C18,4 15,6 12,6C12,10 10,12 6,12C6,15 4,18 0,18Z"/>`;
export function front(A, B, label) {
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
export const bay = (s, label) => `<svg viewBox="29 92 384 280" role="img" aria-label="${label}">
  <rect class="f-wood" x="29" y="92" width="384" height="280"/>${inside("A", s)}
  <svg x="49" y="106" width="364" height="252" viewBox="49 106 364 252" overflow="hidden">${door("A", s.open)}</svg></svg>`;

// 격자 조각: lv 만큼 아래에서부터 빛이 참
export const grid = (cols, rows, color, lv, label) => {
  const w = cols * C + 16, h = rows * C + 16, inner = rows * C;
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><rect class="f-dark" x="8" y="8" width="${w-16}" height="${h-16}"/>
    <rect x="8" y="${8 + inner * (1 - lv)}" width="${w-16}" height="${inner * lv}" style="fill:${color}"/>
    <path class="f-panel" fill-rule="evenodd" d="M0,0H${w}V${h}H0Z ${holes(8, 8, cols, rows, C, C)}"/></svg>`;
};
// 이미 그려진 하우징의 한 칸을 새 상태로 움직임
export function setBay(root, n, s) {
  const b = root.querySelector(`.bay[data-n="${n}"]`);
  b.dataset.item = s.item; b.dataset.lit = s.lit;
  if (s.lit) b.querySelector(".glow").style.fill = COLOR[s.mode];
  root.querySelector(`[data-door="${n}"]`).style.transform = `translateX(${s.open ? DOOR[n].open : 0}px)`;
}
