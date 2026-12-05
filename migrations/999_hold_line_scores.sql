CREATE TABLE IF NOT EXISTS rift_hold_line_scores (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  wave INTEGER NOT NULL CHECK(wave BETWEEN 1 AND 1000000),
  recorded_ms INTEGER NOT NULL,
  bucket TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS rift_hold_line_rank ON rift_hold_line_scores(wave DESC, recorded_ms ASC);
CREATE INDEX IF NOT EXISTS rift_hold_line_quota ON rift_hold_line_scores(bucket);
