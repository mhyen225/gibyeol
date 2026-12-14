# 기별

빛으로 서로의 지금을 전하는 룸메이트 조명. 고려대학교 디자인조형학부 디자인 프로토타이핑 기말 프로젝트 (Track B).

- 소개 페이지: https://mhyen225.github.io/gibyeol/
- 제어 앱: https://mhyen225.github.io/gibyeol/app.html
- Figma 디자인 시스템: https://www.figma.com/design/sfW8MJnQqFq7bGmQQPlxJk

## 구성

| 폴더 | 내용 |
|---|---|
| `web/` | 소개 페이지와 제어 앱 (HTML, CSS, JS). GitHub Pages로 배포 |
| `remember_lamp/` | Arduino Uno 펌웨어와 배선도 |
| `bridge/` | 아두이노 시리얼과 Supabase를 잇는 Python 브리지 |
| `supabase/` | 데이터베이스 스키마 |
| `tokens.css` | 디자인 토큰 (색, 타이포, 간격, 모서리, 모션) |

## 실행

1. `remember_lamp/remember_lamp.ino`를 Arduino Uno에 업로드합니다.
2. 아두이노 IDE를 닫고 브리지를 실행합니다: `bridge/run.sh`
3. 휴대폰에서 제어 앱 주소를 엽니다.

## 사용한 도구

GitHub, GitHub Pages, Supabase, Python, Arduino, Figma
