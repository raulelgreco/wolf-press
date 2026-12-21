-- Textos enviados para as chamadas (itens de páginas do tipo "chamadas") e suas versões (arquivo Word no R2 + HTML para leitura).
-- situacao: enviado | modificacoes | recusado | aprovado_modificacoes | aprovado
CREATE TABLE submissoes (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  conta_id TEXT NOT NULL,
  titulo TEXT NOT NULL,
  resumo TEXT NOT NULL,
  coautores TEXT NOT NULL DEFAULT '',
  situacao TEXT NOT NULL DEFAULT 'enviado',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX submissoes_item ON submissoes (item_id, created_at);
CREATE INDEX submissoes_conta ON submissoes (conta_id, created_at);
CREATE TABLE submissoes_versoes (
  id TEXT PRIMARY KEY,
  submissao_id TEXT NOT NULL,
  numero INTEGER NOT NULL,
  arquivo TEXT NOT NULL,
  nome TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  html TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (submissao_id, numero)
);
