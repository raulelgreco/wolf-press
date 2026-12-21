-- Contas de autor (módulo de chamadas): separadas dos usuários do painel; sem senha.
-- Entram por link no e-mail (contas_links guarda só o resumo sha256 do código, uso único) ou pelo Google (google_sub).
CREATE TABLE contas (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL DEFAULT '',
  google_sub TEXT UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE contas_sessoes (
  token_hash TEXT PRIMARY KEY,
  conta_id TEXT NOT NULL REFERENCES contas(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE INDEX contas_sessoes_conta ON contas_sessoes (conta_id);
CREATE TABLE contas_links (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  destino TEXT NOT NULL DEFAULT '/conta',
  expires_at TEXT NOT NULL
);
