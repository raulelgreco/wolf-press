-- Página Atuação (texto de abertura e fechamento editáveis). A tabela pages é refeita para aceitar a chave nova.
CREATE TABLE pages_nova (
  key TEXT PRIMARY KEY CHECK (key IN ('site', 'sobre', 'contato', 'privacidade', 'atuacao')),
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT INTO pages_nova (key, data, updated_at) SELECT key, data, updated_at FROM pages;
DROP TABLE pages;
ALTER TABLE pages_nova RENAME TO pages;
