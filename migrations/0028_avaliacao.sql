-- Avaliação dos textos das chamadas. Cada versão recebe a decisão do organizador (recusado | aprovado_modificacoes | aprovado)
-- e um parecer; os grifos (trecho + comentário) ficam por versão, na posição do bloco (data-p) e do texto dentro dele.
ALTER TABLE submissoes_versoes ADD COLUMN decisao TEXT NOT NULL DEFAULT '';
ALTER TABLE submissoes_versoes ADD COLUMN parecer TEXT NOT NULL DEFAULT '';
ALTER TABLE submissoes_versoes ADD COLUMN decidido_at TEXT;
CREATE TABLE submissoes_notas (
  id TEXT PRIMARY KEY,
  versao_id TEXT NOT NULL,
  p INTEGER NOT NULL,
  inicio INTEGER NOT NULL,
  fim INTEGER NOT NULL,
  trecho TEXT NOT NULL,
  comentario TEXT NOT NULL,
  autor TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX submissoes_notas_versao ON submissoes_notas (versao_id, p, inicio);
