-- 信笺 · 初始表结构
-- 草稿（draft）与已封缄（sealed）的信共用一张表，由 status 区分。
-- letter_code 在草稿阶段生成，一直沿用到封缄后的 /inbox/{letterCode}。

CREATE TABLE IF NOT EXISTS letters (
  letter_code  TEXT PRIMARY KEY,
  status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sealed')),
  -- 1 = 公开（封缄后出现在公共信箱 /public）；0 = 隐私
  is_public    INTEGER NOT NULL DEFAULT 0 CHECK (is_public IN (0, 1)),
  -- 1 = content 为 CipherEnvelope JSON 密文；0 = content 为明文 JSON
  has_password INTEGER NOT NULL DEFAULT 0 CHECK (has_password IN (0, 1)),
  -- 未加密：{"title":"…","body":"…"}；已加密：CipherEnvelope JSON 字符串
  content      TEXT NOT NULL DEFAULT '',
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  sealed_at    TEXT
);

-- 公共信箱：按封缄时间倒序列出 sealed + is_public 的信封
CREATE INDEX IF NOT EXISTS idx_letters_public_sealed
  ON letters (is_public, status, sealed_at DESC);
