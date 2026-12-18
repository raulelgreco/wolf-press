-- Lixeira: o que é excluído no painel fica aqui por 30 dias (a linha inteira em JSON) e pode ser restaurado.
CREATE TABLE trash (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('post', 'item')),
  data TEXT NOT NULL,
  deleted_at TEXT NOT NULL
);
