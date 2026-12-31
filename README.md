# AI 장보기 매칭

둘 다 남긴 것만 장바구니로. 냉장고 문에 AI가 추천한 이유가 쪽지로 붙어 있습니다(브랜드는 가림). 같이 사는 두 사람이 각자 싫은 쪽지를 떼면, 둘 다 남긴 것만 냉장고 안, 곧 공유 장보기 메모에 올라갑니다.

- 주소: https://ai-jangbogi.yjlee-k94.workers.dev
- 출처: [GenRank.com](https://www.genrank.com/ko-kr) (AI 6종이 실제 질문에 어떤 제품·브랜드를 추천했는지 매주 측정한 데이터)
- GenRank 개발·영상 공모전 개발 부문 출품작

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
| `/sitemap.xml`, `/robots.txt` | 검색용 |
| `/api/status` | 지금 쓰는 데이터의 주, 출처(GenRank/가짜), 마지막 갱신 결과 |

### 빈 결과·느린 응답·오류

- 겹친 것이 없으면 "냉장고가 비었어요" 화면에서 한 명만 남긴 후보를 바로 펼쳐 보여 줍니다.
- 첫 화면의 품목과 쪽지는 HTML에 같이 실려 와서 기다리지 않고 보입니다. 다른 화면은 불러오는 동안 쪽지 자리를 그려 두고, 4초가 넘으면 오래 걸린다는 안내를, 15초가 넘으면 다시 시도 버튼이 있는 오류 화면을 보여 줍니다. 인터넷이 끊긴 경우는 따로 안내합니다.
- API 오류, 없는 초대 링크, 이미 다른 사람이 들어간 링크는 각각 이유와 다음 행동(다시 시도, 처음으로)을 보여 줍니다.
- 이번 주 측정에서 쓸 후보가 없는 품목은 숨기고, 모두 없으면 다음 주에 다시 오라는 안내를 보여 줍니다.

## 직접 돌려 보기

```sh
npm ci
node scripts/build.mjs        # 가짜 데이터 카드와 public/icons.js 만들기
npm test                      # 가리기, 매칭, 가상 상대 테스트
npx wrangler dev              # http://localhost:8787
```

GenRank 키로 실제 데이터를 받아 보려면 `.dev.vars`에 `GENRANK_API_KEY=...`를 넣고 `npx wrangler dev` 뒤 `POST /api/refresh`를 부릅니다. `.dev.vars`는 커밋하지 않습니다.

## 출처와 라이선스

- 데이터: [GenRank.com](https://www.genrank.com/ko-kr). 원본 지수를 재배포하지 않으며, 화면의 문장은 GenRank가 측정한 AI 답변에서 브랜드를 가린 발췌입니다.
- GenRank API 클라이언트(`scripts/lib/`)는 같은 저장소 주인의 [ai-dongne](https://github.com/yj9404/ai-dongne)(MIT)에서 가져와 고쳤습니다.
- 개발 규칙은 [CLAUDE.md](CLAUDE.md), 결정 기록은 [DECISIONS.md](DECISIONS.md)에 있습니다.
