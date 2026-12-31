-- 두 사람의 장보기 매칭 한 건 = 행 하나. 고른 것과 메모 체크는 JSON으로 둔다.
CREATE TABLE IF NOT EXISTS pairs (
  id TEXT PRIMARY KEY,
  situation TEXT NOT NULL,
  week TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  a_token TEXT NOT NULL,
  a_name TEXT NOT NULL DEFAULT '',
  a_picks TEXT,
  b_token TEXT,
  b_name TEXT NOT NULL DEFAULT '',
  b_picks TEXT,
  checks TEXT NOT NULL DEFAULT '{}'
);
