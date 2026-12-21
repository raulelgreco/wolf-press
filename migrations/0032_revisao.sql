-- Revisão igual à do Word: sugestões de troca (excluir, incluir, substituir), estado e respostas.
ALTER TABLE submissoes_notas ADD COLUMN tipo TEXT NOT NULL DEFAULT 'comentario';
ALTER TABLE submissoes_notas ADD COLUMN sugestao TEXT NOT NULL DEFAULT '';
ALTER TABLE submissoes_notas ADD COLUMN estado TEXT NOT NULL DEFAULT 'aberta';
ALTER TABLE submissoes_notas ADD COLUMN decidido_at TEXT;
CREATE TABLE submissoes_respostas (
  id TEXT PRIMARY KEY,
  nota_id TEXT NOT NULL,
  autor TEXT NOT NULL,
  papel TEXT NOT NULL,
  texto TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX submissoes_respostas_nota ON submissoes_respostas (nota_id, created_at);
