#!/bin/bash
# 처음 한 번: 가상환경 만들고 라이브러리 설치. 그다음부터는 바로 실행
cd "$(dirname "$0")"
if [ ! -d venv ]; then
  python3 -m venv venv && ./venv/bin/pip install -q -r requirements.txt
fi
./venv/bin/python bridge.py "$@"
