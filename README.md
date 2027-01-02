# AI 장보기 매칭

둘 다 남긴 것만 장바구니로. 냉장고 문에 AI가 추천한 이유가 쪽지로 붙어 있습니다(브랜드는 가림). 같이 사는 두 사람이 각자 싫은 쪽지를 떼면, 둘 다 남긴 것만 냉장고 안, 곧 공유 장보기 메모에 올라갑니다.

- 주소: https://ai-jangbogi.yjlee-k94.workers.dev
- 출처: [GenRank.com](https://www.genrank.com/ko-kr) (AI 6종이 실제 질문에 어떤 제품·브랜드를 추천했는지 매주 측정한 데이터)
- GenRank 개발·영상 공모전 개발 부문 출품작

## 실행 방법과 API

### 직접 돌려 보기

필요한 것: Node.js 22 이상. Cloudflare 계정과 GenRank 키는 없어도 됩니다(가짜 데이터와 로컬 D1로 돕니다).

```sh
git clone https://github.com/yj9404/ai-jangbogi.git && cd ai-jangbogi
npm ci
node scripts/build.mjs        # 가짜 데이터 카드(src/generated/)와 public/icons.js 만들기
npm test                      # 가리기, 매칭, 가상 상대, API 테스트
npx wrangler dev              # http://localhost:8787 (로컬 D1을 씀, 테이블은 첫 요청 때 생김)
```

둘이 고르기를 터미널에서 끝까지 돌려 보기:

```sh
H=http://localhost:8787
curl -s $H/api/cards?i=ramen,water                                   # 쪽지 id 확인(ramen-1 …)
curl -s -X POST $H/api/pairs -d '{"i":"ramen,water","name":"지수"}'   # → {"id":"…","token":"A토큰"}
curl -s -X POST $H/api/pairs/{id}/join -d '{"name":"민호"}'           # → {"token":"B토큰"}
curl -s -X POST $H/api/pairs/{id}/picks -d '{"t":"A토큰","picks":{"ramen-1":"like","water-1":"like"}}'
curl -s -X POST $H/api/pairs/{id}/picks -d '{"t":"B토큰","picks":{"ramen-1":"like","water-2":"like"}}'
curl -s "$H/api/pairs/{id}?t=A토큰"                                   # result.matched에 ramen-1만, 브랜드 공개
```

실제 GenRank 데이터를 받아 보려면 `.dev.vars`에 `GENRANK_API_KEY=...`를 넣고 `npx wrangler dev` 뒤 `curl -X POST $H/api/refresh`를 부릅니다. `.dev.vars`는 커밋하지 않습니다.

배포: 저장소를 Cloudflare Workers Builds에 연결하면 `main`에 push할 때 `node scripts/build.mjs` 뒤 `wrangler deploy`로 올라갑니다. D1 데이터베이스(`ai-jangbogi`)를 만들어 `wrangler.jsonc`의 `database_id`에 적고, Worker 비밀 변수 `GENRANK_API_KEY`를 넣습니다(`.github/workflows/worker-secret.yml`이 GitHub 시크릿에서 옮겨 줍니다).

품목 공유 그림을 다시 만들 때: `python3 scripts/make-og.py <글꼴 폴더>` (Pillow, IBM Plex Sans KR TTF 필요).

### API (`src/worker.js`)

모두 JSON입니다. 브라우저가 부르는 것은 이 Worker API뿐이고, GenRank는 부르지 않습니다.

| 메서드 | 경로 | 하는 일 |
|---|---|---|
| GET | `/api/status` | 지금 쓰는 데이터의 주, 출처(GenRank/가짜), 품목, 마지막 갱신 결과 |
| GET | `/api/facts` | 품목별로 답변에서 센 숫자(이름 없음) |
| GET | `/api/cards?i={key,…}&w={주}` | 브랜드를 가린 쪽지. `i`가 없으면 전 품목 |
| POST | `/api/refresh` | GenRank 새 측정 주를 확인하고 받기. 이번 주 데이터가 있거나 6시간 안에 확인했으면 GenRank를 부르지 않습니다 |
| POST | `/api/solo` | 혼자 해 보기. 본문 `{ i, picks, n }` → 가상 상대와 맞춘 결과(브랜드 공개) |
| POST | `/api/again` | 지난 메모의 제품이 이번 주에도 추천에 있는지. 본문 `{ list: [{ key, slug }] }` |
| POST | `/api/pairs` | 둘이 고르기 시작. 본문 `{ i, name, w }` → `{ id, token, seat: 'a' }` |
| GET | `/api/pairs/{id}?t={token}` | 페어 상태(누가 끝냈는지). 둘 다 끝냈으면 결과(겹친 것, 한 명만 남긴 것, 거부권으로 빠진 것)와 메모 체크 |
| POST | `/api/pairs/{id}/join` | 초대받은 사람이 들어오기. 본문 `{ name }` → `{ token, seat: 'b' }` |
| POST | `/api/pairs/{id}/picks` | 내 선택 제출. 본문 `{ t, picks: { 쪽지 id: 'like' \| 'pass' \| 'veto' } }` |
| POST | `/api/pairs/{id}/check` | 장보기 메모 체크. 본문 `{ t, cardId, checked }`. 두 사람 화면에 같이 반영됩니다 |

### GenRank API에서 부르는 것 (`src/genrank.js`, Worker에서만)

| 경로 | 언제 | 차감 |
|---|---|---|
| `GET /api/v2/runs?scope=national&weeks=2&language=ko` | 새 측정 주가 완료됐는지 볼 때(최대 6시간에 한 번) | 1회 |
| `GET /api/v2/questions/results?slugs={질문 35개}&language=ko` | 새 주가 완료되면 한 번에, 또는 못 받은 품목만 | 받은 질문 수 |

키는 `Authorization: Bearer` 헤더로만 보내고, 오류 메시지에 키가 섞이면 가립니다. 429는 한 번 기다렸다 다시 부르고, 한도 소진(`QUOTA_EXCEEDED`)이면 남은 만큼만 받거나 자정(KST) 뒤로 미룹니다.

## 누가, 언제 쓰나

- 신혼부부가 혼수로 세탁건조기·매트리스·침구·식기세척기를 고르다 "어느 브랜드가 좋대" 얘기만 돌고 정하지 못할 때
- 이사를 앞둔 두 사람이 포장이사 업체·정수기·로봇청소기·공기청정기를 정해야 할 때
- 같이 사는 사람과 주말 장보기 전에 라면·세제·생수·화장지를 뭘로 살지 맞출 때

브랜드 이름을 보면 익숙한 쪽으로 쏠리기 쉽습니다. 이유만 보고 고르면 각자 무엇을 중요하게 여기는지가 드러나고, 겹친 것만 남으니 바로 장볼 목록이 됩니다.

## 쓰는 법

1. 첫 화면에서 오늘 살 품목을 고릅니다. 35개 가운데 8개까지 담을 수 있고, 주간 장보기·이사 준비·신혼 살림은 한 번에 담는 묶음입니다. 처음에는 주간 장보기 네 개가 담겨 있어 바로 시작할 수 있습니다. 품목마다 냉장고 문 한 칸이 되고, 칸마다 쪽지가 네 장까지 붙습니다.
2. 품목마다 쪽지를 **두 장까지만** 남깁니다(한 장도 안 남겨도 됩니다). 쪽지를 누르면 크게 읽을 수 있고, 검은 자석(거부권)은 한 장에만 붙일 수 있습니다. 거부권을 붙이면 상대가 남겨도 빠집니다.
3. 다 고르면 **상대에게 링크 보내기**로 초대 링크가 나옵니다. 상대는 가입 없이 자기 문에서 같은 품목의 같은 쪽지를 고릅니다.
4. 둘 다 끝나면 냉장고 문을 당겨 엽니다. 안에는 둘 다 남긴 것만 있고, 그때 브랜드(제품명)가 보입니다. 한 명만 남긴 것과 거부권으로 빠진 것은 접혀 있습니다.
5. 냉장고 안이 그대로 장보기 메모입니다. 산 물건을 누르면 점선 자리가 채워지고, 두 사람 화면에 같이 반영됩니다. 글로 복사해 메신저에 붙일 수도 있습니다.
6. **가상 상대와 혼자 해 보기**는 같은 규칙(품목마다 두 장)으로 고르는 가상 상대와 맞춰 봅니다. AI가 많이 추천한 후보를 조금 더 좋아하게 정해져 있습니다.

7. 다음에 다시 열면 첫 화면 맨 위에 지난 장보기 메모가 붙어 있고, 눌러서 그대로 엽니다. 새 측정 주가 나온 뒤에는 지난 메모의 제품 가운데 이번 주에도 AI가 추천하는 것이 몇 개인지 알려 줍니다(이 기기에만 저장).

### 두 사람이 끝까지 고른 예시 (시연용)

시연용으로 만든 예시입니다. "지수"와 "민호"는 지어낸 이름이고, 개발에 쓴 AI(Claude)가 브라우저에서 두 사람 역할을 나눠 매운 라면·세탁세제를 앱에서 실제로 처음부터 끝까지 골라 본 결과입니다(12월 27일 주 측정 카드, 초대 링크와 거부권, 메모 체크까지 실제 API로 저장). 링크를 열면 결과와 장보기 메모를 볼 수 있습니다: https://ai-jangbogi.yjlee-k94.workers.dev/p/i54m4sm6uk

| 1. 각자 냉장고 문에서 쪽지 떼기 | 2. 둘 다 끝나면 문에 서로의 쪽지 | 3. 둘 다 남긴 것만 장보기 메모로 |
|---|---|---|
| ![품목마다 브랜드를 가린 쪽지 네 장, 두 장만 남기라는 안내와 거부권](docs/screens/1-door.png) | ![두 사람 문에 남긴 쪽지가 붙고 냉장고 열기 버튼](docs/screens/2-both-done.png) | ![둘 다 남긴 불닭볶음면과 크로바 엑티브겔, 하나는 지수님이 담음 표시, 메모에 못 오른 4장과 민호님 거부권](docs/screens/3-memo.png) |

결과에서 둘 다 남긴 2장(불닭볶음면, 크로바 엑티브겔 19L)만 메모에 올랐고, 한 명만 남긴 3장과 민호가 거부권을 쓴 1장은 접힌 목록으로 갔습니다. 메모에서 산 물건을 누르면 두 사람 화면에 같이 "지수님이 담음"처럼 표시됩니다. 메모의 제품마다 GenRank.com 질문·제품 페이지 링크가 있습니다.

품목마다 페이지가 따로 있습니다(예: `/q/home-appliances-major-best-washing-machine`). AI가 든 추천 이유를 브랜드를 가린 채 모아 보여 주고, 원래 질문의 GenRank.com 페이지로 이어집니다.

## 데이터와 계산 방법

### 쓰는 GenRank 질문 (품목마다 1개, 모두 35개)

| 분야 | 품목 | GenRank 질문 |
|---|---|---|
| 먹거리 | 매운 라면 | `food-instant-best-spicy-ramen` |
|  | 생수 | `food-water-transactional-general` |
|  | 쌀 | `tasty-rice-brands` |
|  | 포기김치 | `food-kimchi-best-general` |
|  | 스틱커피 | `food-coffee-best-instant-coffee` |
|  | 감자칩 | `food-snacks-best-general-3` |
|  | 그릭요거트 | `food-dairy-best-greek-yogurt` |
|  | 즉석밥 | `food-instant-best-instant-rice` |
|  | 파인트 아이스크림 | `food-frozen-best-premium` |
|  | 그래놀라 | `food-breakfast-best-granola` |
|  | 하루 견과 | `daily-nut-packs` |
| 집안 용품 | 세탁세제 | `home-cleaning-transactional-laundry-detergent` |
|  | 화장지 | `home-paper-transactional-general` |
|  | 섬유유연제 | `home-cleaning-best-fabric-softener` |
|  | 주방세제 | `home-cleaning-best-dish-soap` |
|  | 키친타월 | `home-paper-best-general-2` |
|  | 욕실 세정제 | `home-cleaning-best-bathroom-cleaner` |
| 씻고 바르기 | 샴푸 | `beauty-haircare-best-general` |
|  | 미백 치약 | `beauty-oral-best-whitening-toothpaste` |
|  | 선크림 | `sunscreens-ko` |
|  | 바디워시 | `beauty-bath-best-body-wash` |
|  | 수분크림 | `beauty-moisturizer-best-general` |
|  | 순면 생리대 | `beauty-feminine-best-general-2` |
| 아기 | 팬티형 기저귀 | `baby-diapering-best-pant-type` |
|  | 아기 물티슈 | `baby-diapering-best-thick-wipes` |
| 반려동물 | 강아지 사료 | `dog-food-brands-trusted-ko` |
|  | 고양이 모래 | `pets-beds-best-cat-litter-2` |
| 큰 살림과 이사 | 세탁건조기 | `home-appliances-major-best-washing-machine` |
|  | 퀸 매트리스 | `home-mattresses-transactional-memory-foam` |
|  | 호텔식 침구 | `home-bedding-best-hotel-bedding` |
|  | 식기세척기 | `home-appliances-major-best-dishwasher` |
|  | 직수형 정수기 | `home-water-purifiers-best-general-3` |
|  | 로봇청소기 | `home-vacuums-best-robot-vacuum` |
|  | 공기청정기 | `air-purifiers-offer-value-money-ko` |
|  | 포장이사 업체 | `logistics-moving-transactional-packing-moving` |

정의는 [`src/items.js`](src/items.js)에 있습니다. 쪽지가 두 장 이상 나온 품목만 첫 화면에 나옵니다.

### 카드 만들기 ([`src/build.js`](src/build.js), [`src/mask.js`](src/mask.js))

1. `/questions/results`로 위 질문들의 최신 완료 주 결과를 받습니다. 결과에는 AI별 답변 원문(`responses[].response_text`)과 그 답변이 추천한 제품·브랜드(`entities`)가 들어 있습니다.
2. 품목마다 제품을 **추천한 AI 수**가 많은 순, 같으면 평균 순위가 높은 순으로 정렬해 최대 4개를 고릅니다.
3. 각 제품을 추천한 답변에서 그 제품 이름이 나온 문장(이름만 있는 제목이면 바로 아래 설명)을 골라 이름을 `○○`로 가립니다. 가리는 것:
   - 제품 이름 전체와 별칭
   - 이름의 낱말 중 브랜드·제품 라인으로 보이는 것(예: "LG 트롬 AI 워시콤보"의 LG, 트롬, 워시콤보). 질문 문장과 품목 이름에 나온 일반 낱말(세탁기, 매트리스 등)은 가리지 않습니다.
   - 같은 브랜드의 다른 제품 이름, 같은 답변에 나온 다른 후보 이름과 그 브랜드
   - 모델 코드(예: DUE4BGL1E), 괄호 속 다른 표기(예: 프레떼(Frette))
4. 버리는 문장: 이름만 있는 줄, 표의 한 줄, 문장으로 끝나지 않는 것, 가린 자리가 3곳 이상인 것, 이미 다른 카드에 쓴 문장. 추천한다는 말뿐인 문장, 여러 브랜드를 늘어놓은 문장, 안내 문구, 회사 이름이 남아 바로 알아챌 수 있는 문장은 점수를 낮춰, 고를 거리가 있는 문장이 모자랄 때만 씁니다.
5. 카드에 보이는 숫자: "AI 6종 중 n종이 추천"은 이 질문에 답한 AI 가운데 그 제품을 추천한 AI 수입니다. 문장은 무엇이 어떤지 가장 구체적으로 말한 것을 쓰고, 비슷하면 그 제품을 더 높은 순위로 추천한 답변에서 가져옵니다.

브랜드 이름은 서버(Worker)만 갖고 있다가 두 사람이 다 고른 뒤 결과 화면에서 공개합니다. 카드 API(`/api/cards`)에는 이름이 들어가지 않습니다.

### 답변에서 직접 센 숫자 ([`src/facts.js`](src/facts.js))

화면의 숫자는 GenRank가 발표한 수치가 아니라, GenRank가 잰 AI 답변을 이 서비스가 센 것입니다.

- **지난 3주에 없던 이름**: 이번 주 답에 나온 제품·브랜드 중, 최근 4주 동안 나온 횟수(`cells_4w`)가 이번 주에 나온 횟수와 같은 것. 4주 측정이 다 차지 않은 품목(예: 쌀)은 빼고 셉니다. 첫 화면의 합계는 품목별 수를 더한 것입니다.
- **최근 4주 답 24개 중 n개가 추천**: AI 6종 × 4주의 답 중 그 제품을 추천한 답의 수.
- **금액을 말한 답**: 답변 원문에 "12,900원", "2만 원"처럼 금액이 나온 답의 수. "30만 원 이하"처럼 질문의 예산을 되풀이한 것은 세지 않습니다. 첫 화면 설명은 질문에 가성비·예산·견적·저렴·합리적이 들어간 품목과 나머지를 나눠 셉니다.
- 금액을 말한 답이 하나 이하인 품목은 장보기 메모에서 매장에서 값을 비교하라고 알려 줍니다.

센 값은 주마다 D1에 숫자로만 둡니다. `/api/facts`에서 이름 없이 볼 수 있습니다. 아직 못 센 품목은 숫자를 비워 두고, 한도가 남을 때 첫 화면 방문 뒤에 이어서 셉니다.

### 매칭 규칙 ([`src/match.js`](src/match.js))

- 둘 다 남기고, 누구도 거부권을 쓰지 않은 후보만 장보기 메모로 갑니다.
- 한 품목에 후보가 3개 이상이면 2개까지, 2개 이하면 1개까지만 남길 수 있습니다. 전부 남기면 전부 겹쳐서 고르는 뜻이 없어지기 때문입니다.
- 거부권은 한 사람당 1장입니다.

### 갱신 주기

- GenRank 한국 데이터는 매주(일요일 00:00 KST 시작) 측정됩니다.
- Worker 예약 실행이 매시 15분에 돕니다. 이번 주 카드가 다 있으면 GenRank를 부르지 않고, 없으면 최대 6시간에 한 번 `/runs`로 새 측정 주가 완료됐는지 확인합니다. 새 주가 있으면 질문 35개 결과를 한 번에 받아(36회 차감) 가린 카드로 가공해 D1에 저장합니다. 최근 4주만 둡니다.
- 주중에 품목을 늘렸거나 카드 만드는 방식을 바꾸면 모자란 품목만 받아 보탭니다. 하루 한도(100회)가 모자라면 남은 만큼만 받고, 나머지는 한도가 풀리는 자정(KST) 뒤 예약 실행이나 첫 화면 방문 때 이어서 받습니다. 그동안 그 품목은 첫 화면에 나오지 않습니다.
- 둘이 고르기는 페어를 만든 주의 카드로 끝까지 진행하므로, 중간에 주가 바뀌어도 두 사람이 다른 카드를 보지 않습니다.
- 화면 아래에 `출처: GenRank.com, M월 D일 주 측정`을 항상 표시합니다.

## 한계

- 가격 정보가 없습니다. 답변 문장에 가격이 나오면 그대로 보이지만, AI가 측정 당시 말한 값이라 지금 가격과 다를 수 있습니다.
- 추천 문장은 AI 답변 원문 그대로라 사실 여부를 이 서비스가 확인하지 않습니다.
- 답변이 다른 회사 브랜드를 함께 말하면, 그 다른 브랜드 이름은 문장에 남을 수 있습니다(카드 주인 제품의 이름은 가립니다).
- GenRank의 entity는 브랜드와 제품명이 섞여 있어, 한 품목 안에 "코웨이"와 "코웨이 아이콘 정수기 3"처럼 브랜드와 그 브랜드의 제품이 함께 후보가 될 수 있습니다.
- 로그인이 없습니다. 페어는 추측하기 어려운 10자리 링크와 각자의 비밀 토큰으로 구분하며, 링크를 아는 사람은 결과를 볼 수 있습니다.

## 구조

- **Cloudflare Workers**: 정적 화면(`public/`) + API(`src/worker.js`) + 검색·공유용 서버 화면(`src/pages.js`)
- **D1**(SQLite): 페어(고른 품목, 각자 남긴 쪽지, 메모 체크)와 주간 카드 데이터. 테이블은 Worker가 첫 요청 때 만듭니다(`migrations/0001_init.sql`과 같은 내용).
- **GenRank 호출**은 Worker에서만 합니다. 브라우저에서는 부르지 않고, 키는 Worker 비밀 변수 `GENRANK_API_KEY`로만 들어갑니다. 이 비밀 변수는 GitHub Actions(`.github/workflows/worker-secret.yml`)가 GitHub 시크릿에서 옮겨 넣고, 값은 로그에 찍지 않습니다. 원본 응답은 저장소·빌드·D1 어디에도 두지 않고, 가공한 카드만 D1에 둡니다.
- D1을 못 읽으면 오류 화면과 다시 시도 버튼을 보여 주고, D1에 데이터가 아직 없으면 빌드 때 만든 **가짜 데이터**로 동작하고, 화면 위에 가짜 데이터라는 띠가 뜹니다.
- 배포: Cloudflare Workers Builds(Git 연동). `main`은 운영, 다른 브랜치는 미리보기 주소로 빌드됩니다.

### 주소

| 주소 | 내용 |
|---|---|
| `/`, `/s/{newlywed\|moving\|weekly}` | 첫 화면(품목 고르기). `/s/`는 그 묶음이 담긴 채로 열리고 제목·설명·공유 썸네일 태그가 다릅니다 |
| `/?i={품목 key,…}` | 그 품목들의 냉장고 문을 바로 엽니다 |
| `/q/{질문 slug}` | 품목 페이지(서버에서 그림) |
| `/p/{페어 id}` | 초대 링크. 메신저 미리보기에 누가 무엇을 같이 고르자고 하는지 뜹니다. 검색에는 안 잡힙니다 |
| `/sitemap.xml`, `/robots.txt` | 검색용. 사이트맵에 첫 화면, 묶음 3개, 품목 페이지 35개가 다 들어 있습니다 |
| `/og.png`, `/og/{품목 key}.png` | 공유 썸네일. 품목 페이지는 품목마다 다른 그림을 씁니다(`scripts/make-og.py`로 만듦) |

품목 페이지마다 `<title>`, `description`, `canonical`, `og:title`, `og:description`, `og:image`(품목별), `og:url`, JSON-LD(`isBasedOn`에 GenRank 질문 주소)를 서버에서 넣습니다.

### GenRank.com 링크가 있는 곳

- 첫 화면 '품목마다 AI가 든 이유': 품목마다 센 숫자 옆에 그 질문의 GenRank.com 페이지(`/ko-kr/q/{질문}`)
- 쪽지를 크게 본 화면: 그 답이 나온 질문의 GenRank.com 페이지
- 결과(냉장고 안): 메모에 오른 제품마다 질문 페이지와 제품 페이지(`/ko-kr/e/{제품}`), 접힌 후보도 같음
- 품목 페이지: 질문 페이지, 카테고리 페이지(`/ko-kr/c/{카테고리}`)
- 모든 화면 아래: `출처: GenRank.com, M월 D일 주 측정`

### 빈 결과·느린 응답·오류

- 겹친 것이 없으면 "냉장고가 비었어요" 화면에서 한 명만 남긴 후보를 바로 펼쳐 보여 줍니다.
- 첫 화면은 서버에서 다 그려 보내고(품목, 추천 이유, 센 숫자, 품목 페이지 링크) 쪽지도 HTML에 같이 실려 와서 기다리지 않고 보입니다. 다른 화면은 불러오는 동안 쪽지 자리를 그려 두고, 4초가 넘으면 오래 걸린다는 안내를, 15초가 넘으면 다시 시도 버튼이 있는 오류 화면을 보여 줍니다. 인터넷이 끊긴 경우는 따로 안내합니다.
- API 오류, 없는 초대 링크, 이미 다른 사람이 들어간 링크는 각각 이유와 다음 행동(다시 시도, 처음으로)을 보여 줍니다.
- 이번 주 측정에서 쓸 후보가 없는 품목은 숨기고, 모두 없으면 다음 주에 다시 오라는 안내를 보여 줍니다.

## 출처와 라이선스

- 데이터: [GenRank.com](https://www.genrank.com/ko-kr). 원본 지수를 재배포하지 않으며, 화면의 문장은 GenRank가 측정한 AI 답변에서 브랜드를 가린 발췌입니다.
- GenRank API 클라이언트(`scripts/lib/`)는 같은 저장소 주인의 [ai-dongne](https://github.com/yj9404/ai-dongne)(MIT)에서 가져와 고쳤습니다.
- 개발 규칙은 [CLAUDE.md](CLAUDE.md), 결정 기록은 [DECISIONS.md](DECISIONS.md)에 있습니다.
