# 16bit-coding-art

코드로 그리는 16비트 도트 영상 시리즈입니다. 작품마다 폴더 하나를 쓰고, 폴더 이름은
`날짜_플랫폼_컨텐츠종류_사이즈_아이디어번호` 규칙을 따릅니다.

## 작품 목록

| 번호 | 작품 | 폴더 | 실행 파일 |
|---|---|---|---|
| A01 | 운해 — 카르스트 봉우리 위의 하루 (배경음악·바람 소리) | [`261214_YouTube_코딩영상_1920x1080_A01`](261214_YouTube_코딩영상_1920x1080_A01) | [`03_코드/src/index.html`](261214_YouTube_코딩영상_1920x1080_A01/03_코드/src/index.html) |
| A02 | 말티재 — 열두굽이 고갯길의 한낮 | [`261214_YouTube_코딩영상_1920x1080_A02`](261214_YouTube_코딩영상_1920x1080_A02) | [`03_코드/src/index.html`](261214_YouTube_코딩영상_1920x1080_A02/03_코드/src/index.html) |
| A03 | 모닥불 — 절벽 위 밤하늘 아래 화로대 불멍, 가끔 별똥별 (3분 루프) | [`261216_YouTube_코딩영상_1920x1080_A03`](261216_YouTube_코딩영상_1920x1080_A03) | [`03_코드/src/index.html`](261216_YouTube_코딩영상_1920x1080_A03/03_코드/src/index.html) |
| A04 | 라이딩 — 노을 강변 길을 달리는 오토바이와 펄럭이는 판초우의 (3분 루프, pixelcore로 다시 만든 판 v1.2. 전에 직접 짠 v1.4는 `03_코드/98_history`) | [`261218_YouTube_코딩영상_1920x1080_A04`](261218_YouTube_코딩영상_1920x1080_A04) | [`03_코드/src_pixelcore/dist/index.html`](261218_YouTube_코딩영상_1920x1080_A04/03_코드/src_pixelcore/dist/index.html) |

## 맥북에 내려받기

터미널에서 아래 한 줄을 실행하면 `~/Documents/16bit-coding-art`에 저장됩니다.

```bash
git clone https://github.com/BGRofficial/16bit-coding-art.git ~/Documents/16bit-coding-art
```

수정한 뒤 올릴 때는 `git add -A && git commit -m "메시지" && git push`, 다른 곳에서 바뀐 내용을 받을 때는 `git pull` 입니다.

## 새 작품 폴더 만들기

```bash
python3 tools/organize.py plan   --preset mediaart --name "YYMMDD_YouTube_코딩영상_1920x1080_A02"
python3 tools/organize.py create --preset mediaart --name "YYMMDD_YouTube_코딩영상_1920x1080_A02" --root .
```

## pixelcore로 새 작품 만들기 (A05부터)

2026-12-20부터 새 작품(A05부터)은 도트 엔진 **pixelcore**로 만듭니다 (출처 https://github.com/xikhar/pixelcore, MIT 라이선스).
빛과 그림자를 엔진이 도트마다 계산합니다. A01–A03은 직접 짠 WebGL 코드 그대로이고, A04 라이딩은 pixelcore로 다시 만든 판으로 바꿨습니다.

| 넣는 것 | A05부터 (pixelcore) |
|---|---|
| 코드 (엔진 사본 포함) | `03_코드/src/` |
| 더블클릭으로 보는 파일 | `03_코드/src/dist/index.html` |
| 기획 | `01_기획/기획_<이름>.md` |
| 확인 화면 | `07_출력물/캡처/<이름>_<장면>_1920x1080.png` |
| 유튜브 영상 | `07_출력물/렌더/<이름>_<길이>_1920x1080.mp4` (100MB 넘는 파일은 GitHub에 안 올림) |
| 설명 | `08_도큐멘테이션/README.md` |

- 기본 크기: 480x270 도트 → 1920x1080 (도트 1개 = 4픽셀). A01–A04와 같은 5픽셀 도트를 원하면 384x216
- 작품마다 엔진 사본(`engine/`, 라이선스 `engine/LICENSE`)이 들어 있어 도구를 업데이트해도 끝난 작품은 그대로입니다
- pixelcore 도구(Claude 스킬)는 맥 작업 폴더의 `.claude/skills/pixelcore/`에 있고 이 저장소에는 없습니다
- 페이지에는 직접 짠 작품(A01–A04)과 같은 아래 조작 막대(재생·시각·위치·빠르기)와 콘솔을 넣습니다. 본보기는 A04 라이딩의 `03_코드/src_pixelcore/ui.js`·`index.html`이고, 주소에 `?ui=0`을 붙이면 그림만 보입니다
- 예외: A04 라이딩은 직접 짠 판 옆에 나란히 만들었다가 지금 판이 된 것이라 `03_코드/src_pixelcore/`에 있습니다
- 페이지에는 아래 '저작권 띠'도 넣습니다

## 저작권 띠 (모든 작품)

모든 작품 페이지에는 만든 사람 표시로 검은 띠를 둡니다 (2026-12-20부터).

- 자리: 위치를 따로 정하지 않으면 그림 바로 아래, 조작 막대·콘솔 위
- 모양: 직접 그린 도트 글자 `© server_7095`가 줄지어 있고, 2초마다 한 칸씩 왼쪽으로 밀려 오른쪽에서 새 글자가 들어옵니다. 글씨는 가장 작게(도트 1개 = 1px, 띠 높이 13px), 외부 글꼴 없음
- 주소에 `?ui=0`을 붙인 그림만 화면(영상·캡처용)에는 나오지 않습니다. 기기 설정에서 움직임 줄이기를 켜면 멈춘 채로 보입니다
- 넣는 법: `python3 tools/credit/add_credit.py <작품>/03_코드/src/index.html` (그리는 코드는 `tools/credit/credit_band.js`). pixelcore 작품은 `index.html`과 `dist/`의 결과 파일에 모두 넣습니다

## 작품 폴더 구조

| 폴더 | 넣는 것 |
|---|---|
| `00_자료` | 받은 것: 원자료, 브리프 |
| `01_기획` | 내가 쓴 것: 기획 메모, 콘티 |
| `02_레퍼런스` | 참고 이미지·영상 |
| `03_코드/src` | 실행 코드. A01–A03은 `index.html` 한 파일, A05부터는 pixelcore 프로젝트(더블클릭은 `dist/index.html`) |
| `03_코드/src_pixelcore` | 직접 짠 작품 옆에 나란히 만든 pixelcore판 (A04 라이딩은 이것이 지금 판) |
| `03_코드/98_history` | 진행 중 이전 버전 스냅샷 |
| `04_셰이더` | 따로 뺀 셰이더 파일 |
| `05_에셋` | 텍스처·모델·폰트 |
| `06_사운드` | 음악·효과음 |
| `07_출력물` | 캡처 이미지, 렌더 영상 |
| `08_도큐멘테이션` | 작품 설명, 실행 방법 |
| `09_전시자료` | 전시·발표용 자료 |
| `99_보관` | 끝난 것, 폐기 시안 |
