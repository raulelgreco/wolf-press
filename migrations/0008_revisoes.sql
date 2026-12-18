-- Histórico de versões: a cada gravação no painel, guarda como o texto estava antes (até 30 por conteúdo).
CREATE TABLE revisions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('post', 'item', 'page')),
  ref TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX revisions_ref ON revisions (kind, ref, created_at DESC);
