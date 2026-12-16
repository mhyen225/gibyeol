"""
기별 브리지: 아두이노(USB 시리얼) <-> Supabase

- 아두이노가 보내는 JSON 줄  -> slots / device / knocks / events 테이블 갱신
- 앱이 commands 테이블에 넣은 명령 -> 아두이노로 전송
- 3초마다 device.bridge_at 갱신 (앱에서 "연결됨" 표시용)

실행:  ./run.sh          (포트 자동 찾기)
       ./run.sh /dev/cu.usbmodem2101
멈춤:  Ctrl + C
"""
import glob
import json
import sys
import threading
import time
from datetime import datetime, timezone

import requests
import serial

SUPABASE_URL = "https://zlmpprnnggwvwbgxskbh.supabase.co"
SUPABASE_KEY = "sb_publishable_v5ULWZvW6TFYFSeL6nrBYA_bzCTcBKT"   # 공개용 키 (웹에도 들어감)
BAUD = 9600
POLL_SEC = 0.25        # 명령 확인 주기
HEARTBEAT_SEC = 3

REST = f"{SUPABASE_URL}/rest/v1"
http = requests.Session()
http.headers.update({"apikey": SUPABASE_KEY, "Content-Type": "application/json"})

state = {"A": {"q": 0}, "B": {"q": 0}}     # 마지막으로 받은 칸 상태
last_cmd_id = None                          # 마지막으로 보낸 명령 (에러 표시용)
lock = threading.Lock()


def now():
    return datetime.now(timezone.utc).isoformat()


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def db(method, table, query="", body=None):
    try:
        r = http.request(method, f"{REST}/{table}{query}", json=body, timeout=5,
                         headers={"Prefer": "return=minimal"})
        if r.status_code >= 300:
            log("DB 오류", table, r.status_code, r.text[:200])
            return None
        return r
    except requests.RequestException as e:
        log("네트워크 오류", e)
        return None


def get(table, query):
    try:
        r = http.get(f"{REST}/{table}{query}", timeout=5)
        return r.json() if r.ok else []
    except requests.RequestException as e:
        log("네트워크 오류", e)
        return []


# ---------------- 아두이노 -> Supabase ----------------
def handle_line(line):
    global last_cmd_id
    try:
        m = json.loads(line)
    except json.JSONDecodeError:
        return                                   # RAW 출력 같은 일반 텍스트는 무시
    if not isinstance(m, dict):
        return                                   # 숫자만 있는 줄 등은 무시

    if "slot" in m:
        s = m["slot"]
        changed_q = state[s].get("q") != m["q"] or state[s].get("mode") != m["mode"]
        state[s] = m
        db("PATCH", "slots", f"?slot=eq.{s}", {
            "q": m["q"], "item": bool(m["item"]), "door": bool(m["door"]),
            "mode": m["mode"], "ovr": m["ovr"], "updated_at": now()})
        if changed_q:
            db("POST", "events", "", {"slot": s, "q": m["q"], "mode": m["mode"]})
        log(f"{'왼쪽' if s == 'A' else '오른쪽'} 칸  q={m['q']} 물건={m['item']} 문={m['door']} {m['mode']} ovr={m['ovr']}")

    elif "power" in m:
        db("PATCH", "device", "?id=eq.1", {"power": bool(m["power"])})
        log("전원", "켜짐" if m["power"] else "꺼짐")

    elif "knock" in m and m.get("delivered"):
        db("PATCH", "knocks", f"?to_slot=eq.{m['knock']}&status=eq.queued",
           {"status": "delivered", "delivered_at": now()})
        log(f"똑똑 전달됨 -> 칸 {m['knock']}")

    elif "err" in m:
        with lock:
            cid = last_cmd_id
        if cid:
            db("PATCH", "commands", f"?id=eq.{cid}", {"status": "error", "result": m["err"]})
        log("아두이노 거절:", m["err"])


def reader(ser):
    while True:
        try:
            raw = ser.readline()
        except serial.SerialException as e:
            log("시리얼 끊김:", e)
            return
        line = raw.decode("utf-8", "ignore").strip()
        if line:
            try:
                handle_line(line)
            except Exception as e:               # 한 줄 처리에 실패해도 읽기는 계속
                log("처리 실패:", line[:80], e)


# ---------------- Supabase -> 아두이노 ----------------
def build(c):
    cmd, slot, arg = c["cmd"], c.get("slot"), c.get("arg")
    if cmd == "STATUS":
        return "STATUS"
    if cmd == "POWER":
        return f"POWER {arg}" if arg in ("ON", "OFF") else "POWER"
    if slot not in ("A", "B"):
        return None
    if cmd == "MODE" and arg in ("NORMAL", "FOCUS", "SLEEP"):
        return f"MODE {slot} {arg}"
    if cmd == "OVR" and arg in ("ON", "OFF"):
        return f"OVR {slot} {state[slot].get('q', 0)} {arg}"
    if cmd == "KNOCK":
        return f"KNOCK {slot}"
    return None


def send_pending(ser):
    global last_cmd_id
    for c in get("commands", "?status=eq.pending&order=id.asc&limit=10"):
        line = build(c)
        if not line:
            db("PATCH", "commands", f"?id=eq.{c['id']}", {"status": "error", "result": "bad", "done_at": now()})
            continue
        with lock:
            last_cmd_id = c["id"]
        ser.write((line + "\n").encode())
        db("PATCH", "commands", f"?id=eq.{c['id']}", {"status": "done", "done_at": now()})
        if c["cmd"] == "KNOCK":
            db("POST", "knocks", "", {"from_slot": c.get("sender"), "to_slot": c["slot"]})
        log("보냄:", line)
        time.sleep(0.05)


def find_port():
    ports = sorted(glob.glob("/dev/cu.usbmodem*") + glob.glob("/dev/cu.usbserial*")
                   + glob.glob("/dev/ttyACM*") + glob.glob("COM[0-9]*"))
    return ports[0] if ports else None


def main():
    port = sys.argv[1] if len(sys.argv) > 1 else find_port()
    if not port:
        sys.exit("아두이노 포트를 못 찾았어요. USB를 꽂았는지 확인하세요.")
    log("포트:", port, "(Arduino IDE 시리얼 모니터는 꼭 닫아 두세요)")
    ser = serial.Serial(port, BAUD, timeout=1)
    time.sleep(2)                                # 포트 열면 아두이노가 재시작됨

    # 브리지가 꺼져 있던 동안 쌓인 오래된 명령은 실행하지 않음
    db("PATCH", "commands", "?status=eq.pending", {"status": "error", "result": "stale", "done_at": now()})
    rd = threading.Thread(target=reader, args=(ser,), daemon=True)
    rd.start()
    # 포트를 열면 아두이노가 재시작돼 모드가 평상시로 돌아감 → DB에 남은 집중/취침을 다시 적용
    for row in get("slots", "?select=slot,mode"):
        if row.get("mode") in ("FOCUS", "SLEEP") and row.get("slot") in ("A", "B"):
            ser.write(f"MODE {row['slot']} {row['mode']}\n".encode())
            log("모드 복원", row["slot"], row["mode"])
            time.sleep(0.1)
    ser.write(b"STATUS\n")
    log("연결됨. Supabase와 동기화 중")

    last_beat = 0
    try:
        while True:
            if not rd.is_alive():
                log("아두이노와 연결이 끊겼습니다. USB를 다시 꽂고 브리지를 다시 실행하세요.")
                break
            send_pending(ser)
            if time.time() - last_beat > HEARTBEAT_SEC:
                db("PATCH", "device", "?id=eq.1", {"bridge_at": now()})
                last_beat = time.time()
            time.sleep(POLL_SEC)
    except KeyboardInterrupt:
        log("종료")
    finally:
        ser.close()


if __name__ == "__main__":
    main()
