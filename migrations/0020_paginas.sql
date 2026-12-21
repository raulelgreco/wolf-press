-- Páginas criadas no painel (B4): só a inicial é fixa. Tabelas antigas (pages, items.kind) ficam até a separação (fase C).
CREATE TABLE paginas (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL,
  modelo TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  lead TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  foto TEXT,
  opcoes TEXT NOT NULL DEFAULT '{}',
  seo TEXT NOT NULL DEFAULT '{}',
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Endereço antigo → novo (301), preenchido quando o endereço de uma página muda.
CREATE TABLE redirecionamentos (de TEXT PRIMARY KEY, para TEXT NOT NULL, created_at TEXT NOT NULL);

-- Itens sem a lista fixa de tipos; cada um pertence a uma página. extra = campos novos (galeria, arquivo, preço, botão…).
CREATE TABLE items_nova (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT '',
  pagina_id TEXT,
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
  updated_at TEXT NOT NULL,
  slug TEXT NOT NULL DEFAULT '',
  seo TEXT NOT NULL DEFAULT '{}',
  tipo TEXT NOT NULL DEFAULT '',
  extra TEXT NOT NULL DEFAULT '{}'
);
INSERT INTO items_nova (id, kind, pagina_id, title, subtitle, place, date, url, image, body, sort, published, created_at, updated_at, slug, seo, tipo)
  SELECT id, kind,
    CASE kind WHEN 'artigo' THEN '00000000-0000-4000-8000-000000000103' WHEN 'atuacao' THEN '00000000-0000-4000-8000-000000000104' WHEN 'palestra' THEN '00000000-0000-4000-8000-000000000105' WHEN 'projeto' THEN '00000000-0000-4000-8000-000000000106' END,
    title, subtitle, place, date, url, image, body, sort, published, created_at, updated_at, slug, seo, tipo FROM items;
DROP TABLE items;
ALTER TABLE items_nova RENAME TO items;
CREATE INDEX items_pagina ON items (pagina_id, published, sort DESC, date DESC);

-- translations: aceita também 'pagina'.
CREATE TABLE translations_nova (
  kind TEXT NOT NULL CHECK (kind IN ('post', 'item', 'page', 'pagina')),
  ref TEXT NOT NULL,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'it', 'es')),
  data TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (kind, ref, lang)
);
INSERT INTO translations_nova (kind, ref, lang, data, attempts, updated_at) SELECT kind, ref, lang, data, attempts, updated_at FROM translations;
DROP TABLE translations;
ALTER TABLE translations_nova RENAME TO translations;
-- revisions: aceita também 'pagina'.
CREATE TABLE revisions_nova (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('post', 'item', 'page', 'pagina')),
  ref TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
);
INSERT INTO revisions_nova (id, kind, ref, data, created_at) SELECT id, kind, ref, data, created_at FROM revisions;
DROP TABLE revisions;
ALTER TABLE revisions_nova RENAME TO revisions;
-- trash: aceita também 'pagina'.
CREATE TABLE trash_nova (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('post', 'item', 'pagina')),
  data TEXT NOT NULL,
  deleted_at TEXT NOT NULL
);
INSERT INTO trash_nova (id, kind, data, deleted_at) SELECT id, kind, data, deleted_at FROM trash;
DROP TABLE trash;
ALTER TABLE trash_nova RENAME TO trash;
CREATE INDEX revisions_ref ON revisions (kind, ref, created_at DESC);

-- A página de privacidade (texto genérico da LGPD) vira página criada; as demais entram pelo painel.
INSERT INTO paginas (id, slug, tipo, modelo, title, lead, body, foto, opcoes, seo, created_at, updated_at)
  SELECT '00000000-0000-4000-8000-000000000108', 'privacidade', 'texto', 'simples', coalesce(json_extract(data, '$.title'), 'Privacidade'), coalesce(json_extract(data, '$.lead'), ''),
    coalesce(json_extract(data, '$.body'), ''), json_extract(data, '$.photo'), '{}', coalesce(json_extract(data, '$.seo'), '{}'), '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z'
  FROM pages WHERE key = 'privacidade';
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at)
  SELECT 'pagina', '00000000-0000-4000-8000-000000000108', lang, data, attempts, updated_at FROM translations WHERE kind = 'page' AND ref = 'privacidade';
