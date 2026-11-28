-- 任务：一次性配置，可反复做
CREATE TABLE IF NOT EXISTS tasks (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  cat         TEXT    NOT NULL,
  points      INTEGER NOT NULL,
  minutes     INTEGER NOT NULL DEFAULT 0,
  note        TEXT    NOT NULL DEFAULT '',
  active      INTEGER NOT NULL DEFAULT 1,
  sort        INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);

-- 每次完成一条
CREATE TABLE IF NOT EXISTS logs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id     INTEGER NOT NULL,
  day         TEXT    NOT NULL,
  title       TEXT    NOT NULL,
  cat         TEXT    NOT NULL,
  gained      INTEGER NOT NULL,
  secs        INTEGER NOT NULL DEFAULT 0,
  photo       TEXT,
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_logs_day ON logs(day);

-- 自设奖励池
CREATE TABLE IF NOT EXISTS rewards (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT    NOT NULL,
  cost        INTEGER NOT NULL,
  redeemed_at INTEGER,
  created_at  INTEGER NOT NULL
);

INSERT INTO tasks (title, cat, points, minutes, note, active, sort, created_at) VALUES
  ('站桩 30 分钟',   '体魄', 30, 30, '气沉丹田，脚趾抓地', 1, 1, 0),
  ('八段锦',         '心性', 20, 15, '一遍即可，缓为上',   1, 2, 0),
  ('金刚功',         '心性', 25, 20, '一次，不求多',       1, 3, 0),
  ('学英语 25 分钟', '学识', 25, 25, '听读，不做题',       1, 4, 0),
  ('读书 20 分钟',   '学识', 20, 20, '手边一本，翻开就读', 1, 5, 0),
  ('打扫卫生',       '体魄', 10,  0, '扫一处，擦一处',     1, 6, 0),
  ('倒垃圾',         '体魄',  6,  0, '顺手带出门',          1, 7, 0),
  ('办正事 30 分钟', '财库', 30, 30, '推进一件拖着的活',   1, 8, 0);

INSERT INTO rewards (title, cost, redeemed_at, created_at) VALUES
  ('一顿想吃好的',      120, NULL, 0),
  ('买一本想读的书',    200, NULL, 0),
  ('睡前不看手机一晚',   80, NULL, 0),
  ('休息半天',          400, NULL, 0);
