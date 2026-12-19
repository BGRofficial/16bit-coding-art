# 16bit-coding-art

코드로 그리는 16비트 도트 영상 시리즈입니다. 작품마다 폴더 하나를 쓰고, 폴더 이름은
`날짜_플랫폼_컨텐츠종류_사이즈_아이디어번호` 규칙을 따릅니다.

## 작품 목록

| 번호 | 작품 | 폴더 | 실행 파일 |
|---|---|---|---|
| A01 | 운해 — 카르스트 봉우리 위의 하루 (배경음악·바람 소리) | [`261214_YouTube_코딩영상_1920x1080_A01`](261214_YouTube_코딩영상_1920x1080_A01) | [`03_코드/src/index.html`](261214_YouTube_코딩영상_1920x1080_A01/03_코드/src/index.html) |
| A02 | 말티재 — 열두굽이 고갯길의 한낮 | [`261214_YouTube_코딩영상_1920x1080_A02`](261214_YouTube_코딩영상_1920x1080_A02) | [`03_코드/src/index.html`](261214_YouTube_코딩영상_1920x1080_A02/03_코드/src/index.html) |
| A03 | 모닥불 — 절벽 위 밤하늘 아래 화로대 불멍, 가끔 별똥별 (3분 루프) | [`261216_YouTube_코딩영상_1920x1080_A03`](261216_YouTube_코딩영상_1920x1080_A03) | [`03_코드/src/index.html`](261216_YouTube_코딩영상_1920x1080_A03/03_코드/src/index.html) |
| A04 | 라이딩 — 노을 강변 길을 달리는 오토바이와 펄럭이는 판초우의 (3분 루프) | [`261218_YouTube_코딩영상_1920x1080_A04`](261218_YouTube_코딩영상_1920x1080_A04) | [`03_코드/src/index.html`](261218_YouTube_코딩영상_1920x1080_A04/03_코드/src/index.html) |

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

## 작품 폴더 구조

| 폴더 | 넣는 것 |
|---|---|
| `00_자료` | 받은 것: 원자료, 브리프 |
| `01_기획` | 내가 쓴 것: 기획 메모, 콘티 |
| `02_레퍼런스` | 참고 이미지·영상 |
| `03_코드/src` | 실행 코드 (index.html) |
| `03_코드/98_history` | 진행 중 이전 버전 스냅샷 |
| `04_셰이더` | 따로 뺀 셰이더 파일 |
| `05_에셋` | 텍스처·모델·폰트 |
| `06_사운드` | 음악·효과음 |
| `07_출력물` | 캡처 이미지, 렌더 영상 |
| `08_도큐멘테이션` | 작품 설명, 실행 방법 |
| `09_전시자료` | 전시·발표용 자료 |
| `99_보관` | 끝난 것, 폐기 시안 |
