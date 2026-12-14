/*
  Remember Lamp — 말 대신 빛 (2인 룸메이트용)
  전원: 실물 스위치 없이 앱(시리얼 POWER 명령)으로 켜고 끔. 끄면 두 칸 모두 서서히 꺼지고 센서·앱 연결은 계속 동작
  보드: Arduino Uno / 라이브러리: Adafruit NeoPixel (라이브러리 매니저에서 설치)

  칸 A(왼쪽) / 칸 B(오른쪽)마다 IR 2개(물건, 문) + 네오픽셀 스틱 1개

  사분면 (칸마다 따로)
    ① 물건 있음 + 문 닫힘 → 켜짐 (평상시 / 집중 / 취침 색)
    ② 물건 있음 + 문 열림 → 서서히 꺼짐
    ③ 물건 없음 + 문 닫힘 → 꺼짐 (앱으로 켜기/끄기 가능, 30분 뒤 자동 해제)
    ④ 물건 없음 + 문 열림 → 꺼짐 (돌아와 문을 열어도 켜지지 않음. 물건을 넣고 닫으면 ①로 켜짐)
  - 센서가 바뀌면 페이드는 바로 시작, 사분면 확정은 0.8초 뒤
  - 사분면이 확정되어 바뀌면 앱에서 한 조절(override)은 지워짐

  시리얼 (9600, 줄 끝 \n) — 시리얼 모니터에서 직접 쳐서 테스트 가능
    MODE A NORMAL | MODE A FOCUS | MODE A SLEEP   칸 A의 모드
    OVR B 3 ON  | OVR B 3 OFF                     칸 B가 ③일 때만 적용
    KNOCK A                                       칸 A에 기별 (상태와 관계없이 바로 두 번 깜빡임)
    POWER ON | POWER OFF | POWER                  조명 전체 켜기 / 끄기 / 토글 (앱의 전원 스위치)
    STATUS                                        전원 + 두 칸 상태 출력
    RAW                                           센서 원본값 출력 켜기/끄기 (설치·튜닝용)
  출력: {"slot":"A","q":1,"item":1,"door":1,"mode":"NORMAL","ovr":0}
*/

#include <Adafruit_NeoPixel.h>

// ---------------- 핀 ----------------
const uint8_t PIN_ITEM[2]  = {5, 3};   // 물건 IR DO  (A, B)  실제 배선: 물건 A=D5, 물건 B=D3
const uint8_t PIN_DOOR[2]  = {4, 2};   // 문 IR DO    (A, B)  실제 배선: 문 A=D4, 문 B=D2
const uint8_t PIN_STRIP[2] = {6, 7};   // 네오픽셀 DIN (A, B)
const uint8_t NUM_LEDS = 8;

// TCRT5000 모듈은 보통 감지하면 DO가 LOW. 반대로 나오면 HIGH로 바꾸기
const uint8_t DETECT_LEVEL = LOW;

// ---- 감도를 코드로 조절하기 (드라이버 없을 때) ----
// true로 바꾸고 센서 모듈의 AO 핀을 A0~A3에 꽂으면 DO 대신 아날로그 값으로 판단한다.
//   물건 A → A0, 물건 B → A1, 문 A → A2, 문 B → A3
// TCRT5000 AO는 가까이 반사될수록 값이 작아진다. 값 < 기준값 이면 감지.
// 시리얼 모니터에 RAW 를 보내면 실제 값이 찍힌다. 빈 칸 값과 물건 올린 값의 중간으로 기준값을 정할 것.
const bool USE_ANALOG = false;
const uint8_t PIN_ITEM_AO[2] = {A1, A0};   // 배선이 엇갈려서 A↔B 바꿈
const uint8_t PIN_DOOR_AO[2] = {A2, A3};
int ITEM_TH[2] = {500, 500};   // 물건 A, B 기준값
int DOOR_TH[2] = {500, 500};   // 문 A, B 기준값
int itemRaw[2], doorRaw[2];

// ---------------- 튜닝 값 ----------------
const uint8_t MAX_BRIGHT = 120;               // 0~255. USB 전류 때문에 120 이하 권장
const unsigned long DEBOUNCE_MS = 300;        // 센서 값이 이만큼 그대로면 상태로 인정
const unsigned long FADE_ON_MS  = 800;        // 켜질 때
const unsigned long FADE_OFF_MS = 800;        // 꺼질 때
const unsigned long OVERRIDE_MS = 30UL * 60UL * 1000UL;
const unsigned long KNOCK_MS    = 1600;       // 두 번 깜빡

enum Mode { NORMAL = 0, FOCUS = 1, SLEEP = 2 };
const char* MODE_NAME[3] = {"NORMAL", "FOCUS", "SLEEP"};

struct RGB { float r, g, b; };
//                          평상시(따뜻한 주황)  집중(밝은 웜화이트)  취침(어두운 호박색)
const RGB   MODE_COLOR[3] = {{255, 140, 30}, {90, 140, 255}, {255, 95, 15}};   // 평상시 주황, 집중 파랑, 취침 진한 주황
const RGB   KNOCK_COLOR = {120, 230, 30};   // 기별: 연두 (--color-knock)
const float MODE_LEVEL[3] = {1.0, 1.0, 0.45};   // 평상시, 집중, 취침 밝기
const RGB   REMOTE_COLOR  = {255, 140, 60};   // ③에서 앱으로 켰을 때 (귀가 예고)
const float REMOTE_LEVEL  = 0.4;

struct Slot {
  char name;
  uint8_t rawQ;               // 지금 센서값 기준 사분면 (페이드용, 즉시)
  uint8_t candQ;              // 디바운스 후보
  unsigned long candSince;
  uint8_t q;                  // 확정 사분면
  bool item, door;
  Mode mode;
  bool ovrActive, ovrOn;
  uint8_t ovrQ;
  unsigned long ovrSince;
  bool knockPending;
  unsigned long knockStart;
  bool knocking;
  RGB col;                    // 지금 색 (밝기와 따로 움직임 → 꺼질 때도 색이 유지됨)
  float lvl;                  // 지금 밝기 0~1
};

Adafruit_NeoPixel strips[2] = {
  Adafruit_NeoPixel(NUM_LEDS, PIN_STRIP[0], NEO_GRB + NEO_KHZ800),
  Adafruit_NeoPixel(NUM_LEDS, PIN_STRIP[1], NEO_GRB + NEO_KHZ800)
};
Slot slots[2];
bool rawPrint = false;
bool powerOn = true;                          // 전원을 켜면 기본은 켜짐
unsigned long lastTick = 0, lastRaw = 0;
char buf[40];
uint8_t bufLen = 0;

// ---------------- 사분면 ----------------
uint8_t quadrant(bool item, bool doorClosed) {
  if (item)  return doorClosed ? 1 : 2;
  return doorClosed ? 3 : 4;
}

void readSensors(Slot& s, uint8_t i) {
  if (USE_ANALOG) {
    long a = 0, b = 0;                                 // 8번 읽어 평균 (흔들림 줄이기)
    for (uint8_t k = 0; k < 8; k++) { a += analogRead(PIN_ITEM_AO[i]); b += analogRead(PIN_DOOR_AO[i]); }
    itemRaw[i] = a / 8;
    doorRaw[i] = b / 8;
    s.item = itemRaw[i] < ITEM_TH[i];
    s.door = doorRaw[i] < DOOR_TH[i];                  // 문이 센서를 덮음 = 닫힘
  } else {
    s.item = digitalRead(PIN_ITEM[i]) == DETECT_LEVEL;
    s.door = digitalRead(PIN_DOOR[i]) == DETECT_LEVEL; // 문이 센서를 덮음 = 닫힘
  }
  s.rawQ = quadrant(s.item, s.door);
}

void report(const Slot& s) {
  Serial.print(F("{\"slot\":\""));  Serial.print(s.name);
  Serial.print(F("\",\"q\":"));     Serial.print(s.q);
  Serial.print(F(",\"item\":"));    Serial.print(s.item ? 1 : 0);
  Serial.print(F(",\"door\":"));    Serial.print(s.door ? 1 : 0);
  Serial.print(F(",\"mode\":\""));  Serial.print(MODE_NAME[s.mode]);
  Serial.print(F("\",\"ovr\":"));   Serial.print(s.ovrActive ? (s.ovrOn ? 1 : 2) : 0);
  Serial.println(F("}"));
}

void updateQuadrant(Slot& s, unsigned long now) {
  if (s.rawQ != s.candQ) { s.candQ = s.rawQ; s.candSince = now; }
  if (s.candQ != s.q && now - s.candSince >= DEBOUNCE_MS) {
    s.q = s.candQ;
    s.ovrActive = false;                       // 사분면이 바뀌면 앱 설정 폐기
    report(s);
  }
  if (s.ovrActive && now - s.ovrSince >= OVERRIDE_MS) { s.ovrActive = false; report(s); }
  // 보관된 노크: ① + 평상시가 되면 전달
  if (powerOn && s.knockPending && s.q == 1 && s.rawQ == 1 && s.mode == NORMAL && !s.knocking) {
    s.knockPending = false; s.knocking = true; s.knockStart = now;
    Serial.print(F("{\"knock\":\"")); Serial.print(s.name); Serial.println(F("\",\"delivered\":1}"));
  }
}

// ---------------- 조명 ----------------
// 목표 색과 목표 밝기. 꺼질 때는 색은 그대로 두고 밝기만 0으로
float targetLevel(const Slot& s, RGB& c) {
  c = s.col;
  if (!powerOn) return 0;                     // 앱에서 전원 끔 → 전부 서서히 꺼짐
  // 집중 / 취침은 물건, 문과 관계없이 해제할 때까지 켜 둠
  if (s.mode != NORMAL) { c = MODE_COLOR[s.mode]; return MODE_LEVEL[s.mode]; }
  // 평상시: ① 물건 있음 + 문 닫힘일 때만 켜짐. 문을 열면 서서히 꺼지고, 돌아와서는 물건을 넣고 닫아야 켜짐
  if (s.rawQ == 1) { c = MODE_COLOR[s.mode]; return MODE_LEVEL[s.mode]; }
  // 앱 조절은 확정 사분면 = 센서 사분면 = ③일 때만
  if (s.ovrActive && s.ovrOn && s.rawQ == 3 && s.q == 3) { c = REMOTE_COLOR; return REMOTE_LEVEL; }
  return 0;
}

float approach(float c, float t, float step) {
  if (c < t) return min(c + step, t);
  if (c > t) return max(c - step, t);
  return c;
}

void render(Slot& s, uint8_t i, unsigned long now, unsigned long dt) {
  RGB t;
  float tl = targetLevel(s, t);
  // 밝기: 지금 값에서 방향만 바꿔 따라가므로, 꺼지던 중 다시 켜져도 깜빡이지 않음
  s.lvl = approach(s.lvl, tl, (float)dt / (tl > s.lvl ? FADE_ON_MS : FADE_OFF_MS));
  // 색: 꺼져 있다가 켜질 때는 바로 목표 색, 켜진 채 모드가 바뀌면 서서히
  if (s.lvl < 0.02) s.col = t;
  else {
    float cs = 255.0 * dt / FADE_ON_MS;
    s.col.r = approach(s.col.r, t.r, cs);
    s.col.g = approach(s.col.g, t.g, cs);
    s.col.b = approach(s.col.b, t.b, cs);
  }

  float lv = s.lvl;
  RGB col = s.col;
  if (s.knocking) {
    unsigned long e = now - s.knockStart;
    if (e >= KNOCK_MS) s.knocking = false;
    else {
      float x = sin(PI * e / (KNOCK_MS / 2.0)); x *= x;            // 0→1→0 두 번
      // 지금 빛에서 연두색으로 두 번 바뀌었다 돌아옴. 꺼져 있으면 연두색으로 두 번 켜짐
      lv = max(s.lvl, 0.9f * x);
      RGB base = s.lvl < 0.02 ? KNOCK_COLOR : s.col;
      col.r = base.r + (KNOCK_COLOR.r - base.r) * x;
      col.g = base.g + (KNOCK_COLOR.g - base.g) * x;
      col.b = base.b + (KNOCK_COLOR.b - base.b) * x;
    }
  }

  // 감마는 밝기에만 적용 → R:G:B 비율이 끝까지 유지돼서 꺼질 때 빨갛게 변하지 않음
  float L = pow(lv, 2.2) * MAX_BRIGHT / 255.0;
  uint32_t c = strips[i].Color((uint8_t)(col.r * L), (uint8_t)(col.g * L), (uint8_t)(col.b * L));
  for (uint8_t p = 0; p < NUM_LEDS; p++) strips[i].setPixelColor(p, c);
  strips[i].show();
}

// ---------------- 시리얼 명령 ----------------
int slotIndex(char c) {
  if (c == 'A' || c == 'a') return 0;
  if (c == 'B' || c == 'b') return 1;
  return -1;
}

void reportPower();

void handleCommand(char* line, unsigned long now) {
  char* cmd = strtok(line, " ");
  if (!cmd) return;
  char* a1 = strtok(NULL, " ");
  char* a2 = strtok(NULL, " ");
  char* a3 = strtok(NULL, " ");
  int i = a1 ? slotIndex(a1[0]) : -1;

  if (!strcmp(cmd, "STATUS")) {
    reportPower();
    report(slots[0]); report(slots[1]); return;
  }
  if (!strcmp(cmd, "RAW"))    { rawPrint = !rawPrint; return; }
  if (!strcmp(cmd, "POWER")) {
    if (!a1)                    powerOn = !powerOn;
    else if (!strcmp(a1, "ON"))  powerOn = true;
    else if (!strcmp(a1, "OFF")) powerOn = false;
    else { Serial.println(F("{\"err\":\"power\"}")); return; }
    reportPower();
    return;
  }
  if (i < 0) { Serial.println(F("{\"err\":\"slot\"}")); return; }
  Slot& s = slots[i];

  if (!strcmp(cmd, "MODE") && a2) {
    if      (!strcmp(a2, "NORMAL")) s.mode = NORMAL;
    else if (!strcmp(a2, "FOCUS"))  s.mode = FOCUS;
    else if (!strcmp(a2, "SLEEP"))  s.mode = SLEEP;
    else { Serial.println(F("{\"err\":\"mode\"}")); return; }
    report(s);
  } else if (!strcmp(cmd, "OVR") && a2 && a3) {
    uint8_t q = atoi(a2);
    // 앱이 본 사분면과 지금 사분면이 다르면 무시 (늦게 온 명령 방지)
    if (q != s.q || q != 3) { Serial.println(F("{\"err\":\"stale\"}")); return; }
    s.ovrActive = true; s.ovrOn = !strcmp(a3, "ON"); s.ovrQ = q; s.ovrSince = now;
    report(s);
  } else if (!strcmp(cmd, "KNOCK")) {
    // 물건, 문, 모드와 관계없이 바로 전달
    s.knockPending = false; s.knocking = true; s.knockStart = now;
    Serial.print(F("{\"knock\":\"")); Serial.print(s.name); Serial.println(F("\",\"delivered\":1}"));
  } else {
    Serial.println(F("{\"err\":\"cmd\"}"));
  }
}

void reportPower() {
  Serial.print(F("{\"power\":")); Serial.print(powerOn ? 1 : 0); Serial.println(F("}"));
}

void readSerial(unsigned long now) {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n' || c == '\r') {
      if (bufLen) { buf[bufLen] = 0; handleCommand(buf, now); bufLen = 0; }
    } else if (bufLen < sizeof(buf) - 1) {
      buf[bufLen++] = c;
    }
  }
}

// ---------------- 메인 ----------------
void setup() {
  Serial.begin(9600);
  reportPower();
  for (uint8_t i = 0; i < 2; i++) {
    pinMode(PIN_ITEM[i], INPUT);
    pinMode(PIN_DOOR[i], INPUT);
    strips[i].begin();
    strips[i].clear();
    strips[i].show();

    Slot& s = slots[i];
    memset(&s, 0, sizeof(Slot));
    s.name = 'A' + i;
    s.mode = NORMAL;
    s.col = MODE_COLOR[NORMAL];
    readSensors(s, i);
    s.q = s.candQ = s.rawQ;
    report(s);
  }
  lastTick = millis();
}

void loop() {
  unsigned long now = millis();
  readSerial(now);

  if (now - lastTick >= 10) {                  // 약 100fps
    unsigned long dt = now - lastTick;
    lastTick = now;
    for (uint8_t i = 0; i < 2; i++) {
      readSensors(slots[i], i);
      updateQuadrant(slots[i], now);
      render(slots[i], i, now, dt);
    }
  }

  if (rawPrint && now - lastRaw >= 300) {
    lastRaw = now;
    // 핀 그대로 (센서를 하나씩 손으로 가려 보며 어느 핀인지 찾기용). 1 = 감지
    Serial.print(F("PIN D2=")); Serial.print(digitalRead(2) == DETECT_LEVEL);
    Serial.print(F(" D3="));    Serial.print(digitalRead(3) == DETECT_LEVEL);
    Serial.print(F(" D4="));    Serial.print(digitalRead(4) == DETECT_LEVEL);
    Serial.print(F(" D5="));    Serial.print(digitalRead(5) == DETECT_LEVEL);
    Serial.print(F("   ||   "));
    for (uint8_t i = 0; i < 2; i++) {
      Serial.print(slots[i].name);
      Serial.print(F(" item=")); Serial.print(slots[i].item);
      if (USE_ANALOG) { Serial.print('('); Serial.print(itemRaw[i]); Serial.print('/'); Serial.print(ITEM_TH[i]); Serial.print(')'); }
      Serial.print(F(" door=")); Serial.print(slots[i].door);
      if (USE_ANALOG) { Serial.print('('); Serial.print(doorRaw[i]); Serial.print('/'); Serial.print(DOOR_TH[i]); Serial.print(')'); }
      Serial.print(F(" rawQ=")); Serial.print(slots[i].rawQ);
      Serial.print(i == 0 ? F("   |   ") : F("\n"));
    }
  }
}
