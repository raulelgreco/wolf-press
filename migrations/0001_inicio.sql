-- Sessões do painel: só o SHA-256 do token fica no banco.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at TEXT NOT NULL
);

-- Limite de tentativas (login e formulário de contato) por IP.
CREATE TABLE hits (
  kind TEXT NOT NULL,
  ip TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX hits_kind_ip ON hits (kind, ip, at);

-- Matérias da página inicial.
CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  cover TEXT,
  published INTEGER NOT NULL DEFAULT 0,
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX posts_published ON posts (published, published_at DESC);

-- Artigos publicados, atuação, palestras e projetos: mesma forma, rótulos diferentes no painel.
CREATE TABLE items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('artigo', 'atuacao', 'palestra', 'projeto')),
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  place TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  image TEXT,
  body TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX items_kind ON items (kind, published, sort DESC, date DESC);

-- Textos fixos editáveis: dados gerais do site, Sobre e Contato (JSON).
CREATE TABLE pages (
  key TEXT PRIMARY KEY CHECK (key IN ('site', 'sobre', 'contato')),
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  body TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- Imagens enviadas pelo painel (o arquivo fica no R2 com a chave = id).
CREATE TABLE media (
  id TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

INSERT INTO pages (key, data, updated_at) VALUES
  ('site', '{"name":"raul.el.grecø","tagline":"Professor e pesquisador","intro":"Filosofia, ciência e tecnologia para entender o nosso tempo. Escrevo sobre inteligência artificial, educação e as perguntas antigas que voltam com força quando as máquinas começam a pensar com a gente.","email":"","links":[]}', '2026-12-01T00:00:00.000Z'),
  ('sobre', '{"title":"Sobre","lead":"","body":"Escreva aqui a sua apresentação pelo painel.","photo":null}', '2026-12-01T00:00:00.000Z'),
  ('contato', '{"title":"Contato","body":"Para convites de palestras, parcerias de pesquisa ou uma conversa, escreva pelo formulário."}', '2026-12-01T00:00:00.000Z');
