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
  A: { x: 49, d: doorPath(49, 83), handle: 57, open: 355 },
  B: { x: 400, d: doorPath(400, 438), handle: 742, open: -355 },
};

// 문이 멈추는 자리. 레일이 두 줄이라 한쪽만 열면 반대편 문과 완전히 겹치고,
// 둘 다 열면 두 짝이 가운데에서 겹쳐 양옆이 열린다. 겹칠 때 격자가 딱 맞음
const BOTH = { A: 175.5, B: -179.5 };
const slide = (n, open, other) => `translateX(${open ? (other ? BOTH : { A: DOOR.A.open, B: DOOR.B.open })[n] : 0}px)`;

// 입체감: 빛은 위 왼쪽에서 옴. 겉면에는 판과 같은 입자를 얹음
const DEFS = `<defs>
  <linearGradient id="g-body" x2="0" y2="1"><stop stop-color="#F4EEDF"/><stop offset="1" stop-color="#DDD3BC"/></linearGradient>
  <linearGradient id="g-item" x2="0" y2="1"><stop stop-color="#A7977F"/><stop offset="1" stop-color="#5E5140"/></linearGradient>
  <linearGradient id="g-fall" x2="0" y2="1"><stop stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient>
  <linearGradient id="g-top" x2="0" y2="1"><stop stop-opacity=".16"/><stop offset="1" stop-opacity="0"/></linearGradient>
  <linearGradient id="g-slab" x2="0" y2="1"><stop stop-color="#FFFEF9"/><stop offset=".5" stop-color="#F7F1E2"/><stop offset="1" stop-color="#E3DAC5"/></linearGradient>
  <linearGradient id="g-door" x2=".25" y2="1"><stop stop-color="#FFFDF6"/><stop offset="1" stop-color="#EAE2D0"/></linearGradient>
  <linearGradient id="g-side"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".12" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-opacity="0"/><stop offset="1" stop-opacity=".13"/></linearGradient>
  <linearGradient id="g-knob"><stop stop-color="#FFFDF5"/><stop offset=".5" stop-color="#DED5C0"/><stop offset="1" stop-color="#A99E84"/></linearGradient>
  <radialGradient id="g-hot" cx=".5" cy="0" r=".85"><stop stop-color="#FFF6E2" stop-opacity=".5"/><stop offset=".3" stop-color="#FFF1D6" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></radialGradient>
  <radialGradient id="g-shade"><stop stop-opacity=".7"/><stop offset=".6" stop-opacity=".4"/><stop offset="1" stop-opacity="0"/></radialGradient>
  <radialGradient id="g-shine" cx=".4" cy=".12" r=".6"><stop stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <pattern id="p-grain" width="128" height="128" patternUnits="userSpaceOnUse"><image href="img/grain.png" width="128" height="128"/></pattern>
  <linearGradient id="g-seam"><stop stop-opacity="0"/><stop offset=".5" stop-opacity=".4"/><stop offset="1" stop-opacity="0"/></linearGradient>
</defs>`;
// 칸 안: 안쪽 벽과 바닥, 켜졌을 때의 빛, 천장 LED, 물건
function inside(n, s) {
  const x = n === "A" ? 49 : 407, cx = x + 178, l = x + 30, r = x + 327, R = x + 357;
  return `<g class="bay" data-n="${n}" data-lit="${s.lit}" data-item="${s.item}">
    <rect class="f-dark" x="${x}" y="106" width="${n === "A" ? 359 : 357}" height="252"/>
    <g class="lit"><rect class="glow" x="${x}" y="106" width="357" height="252" style="fill:${COLOR[s.mode || "NORMAL"]}"/><rect x="${x}" y="106" width="357" height="252" fill="url(#g-hot)"/></g>
    <rect class="knock" x="${x}" y="106" width="357" height="252"/>
    <path d="M${x},106H${R}L${r},128H${l}Z" opacity=".5"/><path d="M${x},106L${l},128V326L${x},358Z" opacity=".28"/><path d="M${R},106L${r},128V326L${R},358Z" opacity=".36"/>
    <path d="M${x},358L${l},326H${r}L${R},358Z" opacity=".16"/><rect x="${l}" y="128" width="297" height="198" fill="url(#g-fall)"/>
    <g class="lit"><path class="f-led" d="M${cx-64},110H${cx+64}L${cx+58},120H${cx-58}Z"/></g>
    <g class="thing"><ellipse cx="${cx}" cy="345" rx="134" ry="13" fill="url(#g-shade)"/><path fill="url(#g-item)" d="M${cx-110},300C${cx-110},270 ${cx-72},254 ${cx},254S${cx+110},270 ${cx+110},300S${cx+76},348 ${cx},348S${cx-110},330 ${cx-110},300Z"/><ellipse cx="${cx}" cy="300" rx="108" ry="46" fill="url(#g-shine)"/></g></g>`;
}
// 문: 살 두께가 보이게 같은 모양을 어둡게 한 겹 깔고, 앞쪽 문 가장자리에 그림자
const door = (n, open, other) => `<g class="door" data-door="${n}" data-open="${open ? 1 : 0}" style="transform:${slide(n, open, other)}">
  <rect x="${n === "A" ? 413 : 390}" y="106" width="10" height="252" fill="url(#g-seam)"/>
  <path class="f-cut" fill-rule="evenodd" d="${DOOR[n].d}" transform="translate(1.5,2.5)"/><path fill="url(#g-door)" fill-rule="evenodd" d="${DOOR[n].d}"/><path fill="#fff" d="M${DOOR[n].x},106h2V358h-2Z"/><path opacity=".22" d="M${DOOR[n].x + 362},106h2V358h-2ZM${DOOR[n].x},356h364v2h-364Z"/>
  <rect x="${DOOR[n].handle + 2}" y="215" width="17" height="58" opacity=".2"/><rect x="${DOOR[n].handle}" y="212" width="15" height="54" fill="url(#g-knob)"/><rect x="${DOOR[n].handle}" y="212" width="15" height="2" fill="#fff"/><rect x="${DOOR[n].handle}" y="263" width="15" height="3" opacity=".35"/></g>`;

const corner = (x, y, sx, sy) => `<path class="f-edge" transform="translate(${x},${y}) scale(${sx},${sy})" d="M0,0H18C18,4 15,6 12,6C12,10 10,12 6,12C6,15 4,18 0,18Z"/>`;
// 안으로 파인 판: 위와 왼쪽이 어둡고 아래가 밝음
const recess = (x, y, w, hh) => `<rect class="f-cut" x="${x}" y="${y}" width="${w}" height="${hh}"/><rect class="f-face" x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${hh - 1}"/><rect x="${x}" y="${y}" width="${w}" height="14" fill="url(#g-top)"/><rect class="f-panel" x="${x}" y="${y + hh}" width="${w}" height="2"/>`;
export function front(A, B, label) {
  return `<svg viewBox="0 0 809 585" role="img" aria-label="${label}">${DEFS}
    <path fill="url(#g-body)" d="M29,18H781V503H777V585H728V560L743,541L728,522H700L688,543L632,522L440,549L405,514L370,549L178,522L123,543L110,522H82L67,541L82,560V585H33V503H29Z"/><path fill="url(#g-side)" d="M29,18H781V503H777V585H728V560L743,541L728,522H700L688,543L632,522L440,549L405,514L370,549L178,522L123,543L110,522H82L67,541L82,560V585H33V503H29Z"/>
    <path opacity=".3" d="M440,546L405,511L370,546V549L405,514L440,549ZM178,519V522L123,543V540ZM632,519V522L688,543V540ZM440,546L632,519V522L440,549ZM370,546L178,519V522L370,549ZM33,582H82V585H33ZM728,582H777V585H728Z"/>
    <rect width="809" height="15" fill="url(#g-slab)"/><rect width="809" height="1.5" fill="#fff"/><rect class="f-cut" y="15" width="809" height="4"/><rect x="29" y="19" width="752" height="18" fill="url(#g-top)"/>
    ${recess(47, 30, 717, 62)}${recess(47, 366, 717, 116)}
    ${[[52,35,1,1],[759,35,-1,1],[52,88,1,-1],[759,88,-1,-1],[52,371,1,1],[759,371,-1,1],[51,478,1,-1],[760,478,-1,-1]].map((c) => corner(...c)).join("")}
    <rect class="f-cut" x="29" y="489" width="752" height="3"/><rect class="f-panel" x="29" y="492" width="752" height="2"/><path fill="url(#p-grain)" d="M0,0H809V19H781V503H777V585H728V560L743,541L728,522H700L688,543L632,522L440,549L405,514L370,549L178,522L123,543L110,522H82L67,541L82,560V585H33V503H29V19H0Z"/>
    ${inside("A", A)}${inside("B", B)}
    <svg x="49" y="106" width="715" height="252" viewBox="49 106 715 252" overflow="hidden">${door("B", B.open, A.open)}${door("A", A.open, B.open)}<rect x="49" y="106" width="715" height="20" fill="url(#g-top)"/></svg>
  </svg>`;
}
// 왼쪽 칸만 잘라서 보기
export const bay = (s, label) => `<svg viewBox="29 92 404 280" role="img" aria-label="${label}">${DEFS}
  <rect class="f-wood" x="29" y="92" width="404" height="280"/>${inside("A", s)}
  <svg x="49" y="106" width="364" height="252" viewBox="49 106 364 252" overflow="hidden">${door("A", s.open).replace(`${DOOR.A.open}px`, "300px")}<rect x="49" y="106" width="364" height="20" fill="url(#g-top)"/></svg></svg>`;

// 격자 조각: lv 만큼 아래에서부터 빛이 참
export const grid = (cols, rows, color, lv, label) => {
  const w = cols * C + 16, h = rows * C + 16, inner = rows * C;
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><rect class="f-dark" x="8" y="8" width="${w-16}" height="${h-16}"/>
    <rect x="8" y="${8 + inner * (1 - lv)}" width="${w-16}" height="${inner * lv}" style="fill:${color}"/>
    <path class="f-cut" fill-rule="evenodd" transform="translate(1.5,2.5)" d="M0,0H${w}V${h}H0Z ${holes(8, 8, cols, rows, C, C)}"/><path class="f-panel" fill-rule="evenodd" d="M0,0H${w}V${h}H0Z ${holes(8, 8, cols, rows, C, C)}"/></svg>`;
};
// 이미 그려진 하우징의 한 칸을 새 상태로 움직임
export function setBay(root, n, s) {
  const b = root.querySelector(`.bay[data-n="${n}"]`);
  b.dataset.item = s.item; b.dataset.lit = s.lit;
  if (s.lit) b.querySelector(".glow").style.fill = COLOR[s.mode];
  const doors = [...root.querySelectorAll("[data-door]")];
  doors.find((d) => d.dataset.door === n).dataset.open = s.open ? 1 : 0;
  doors.forEach((d) => { d.style.transform = slide(d.dataset.door, d.dataset.open === "1", doors.some((o) => o !== d && o.dataset.open === "1")); });
}
