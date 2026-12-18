-- Páginas criadas no painel (B4): só a inicial é fixa. As seções de hoje viram páginas com os mesmos endereços,
-- textos e traduções. Tabelas antigas (pages, items.kind) ficam até a separação (fase C).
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
INSERT INTO redirecionamentos VALUES ('/artigos', '/publicacoes', '2026-12-17T00:00:00.000Z');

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

-- As páginas que existiam como seções fixas viram páginas criadas, com os textos que já estavam no banco.
INSERT INTO paginas (id, slug, tipo, modelo, title, lead, seo, created_at, updated_at) VALUES ('00000000-0000-4000-8000-000000000101', 'noticias', 'noticias', 'reflexoes', 'Reflexões', 'Todas as matérias, da mais nova à mais antiga.',
  json_object('description', coalesce(json_extract((SELECT data FROM pages WHERE key = 'site'), '$.seo.secoes.noticias'), '')), '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000101', 'en', '{"title": "Reflections", "lead": "Every story, from newest to oldest."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000101', 'it', '{"title": "Riflessioni", "lead": "Tutti gli articoli, dal più recente al più vecchio."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000101', 'es', '{"title": "Reflexiones", "lead": "Todas las notas, de la más nueva a la más antigua."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO paginas (id, slug, tipo, modelo, title, lead, seo, created_at, updated_at) VALUES ('00000000-0000-4000-8000-000000000103', 'publicacoes', 'publicacoes', 'agrupada', 'Publicações', 'Artigos, trabalhos em eventos, livros e capítulos.',
  json_object('description', coalesce(json_extract((SELECT data FROM pages WHERE key = 'site'), '$.seo.secoes.artigos'), '')), '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000103', 'en', '{"title": "Publications", "lead": "Journal articles, conference papers, books and chapters."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000103', 'it', '{"title": "Pubblicazioni", "lead": "Articoli, contributi a convegni, libri e capitoli."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000103', 'es', '{"title": "Publicaciones", "lead": "Artículos, trabajos en eventos, libros y capítulos."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO paginas (id, slug, tipo, modelo, title, lead, seo, created_at, updated_at) VALUES ('00000000-0000-4000-8000-000000000105', 'palestras', 'palestras', 'catalogo', 'Palestras', 'Conversas, aulas abertas e conferências.',
  json_object('description', coalesce(json_extract((SELECT data FROM pages WHERE key = 'site'), '$.seo.secoes.palestras'), '')), '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000105', 'en', '{"title": "Talks", "lead": "Talks, open lectures and conferences."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000105', 'it', '{"title": "Conferenze", "lead": "Incontri, lezioni aperte e conferenze."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000105', 'es', '{"title": "Charlas", "lead": "Charlas, clases abiertas y conferencias."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO paginas (id, slug, tipo, modelo, title, lead, seo, created_at, updated_at) VALUES ('00000000-0000-4000-8000-000000000106', 'projetos', 'portfolio', 'projetos', 'Projetos', 'Pesquisas, produtos e iniciativas que estou construindo.',
  json_object('description', coalesce(json_extract((SELECT data FROM pages WHERE key = 'site'), '$.seo.secoes.projetos'), '')), '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000106', 'en', '{"title": "Projects", "lead": "Research, products and initiatives I am building."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000106', 'it', '{"title": "Progetti", "lead": "Ricerche, prodotti e iniziative che sto costruendo."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at) VALUES ('pagina', '00000000-0000-4000-8000-000000000106', 'es', '{"title": "Proyectos", "lead": "Investigaciones, productos e iniciativas que estoy construyendo."}', 0, '2026-12-17T00:00:00.000Z');
INSERT INTO paginas (id, slug, tipo, modelo, title, lead, body, foto, opcoes, seo, created_at, updated_at)
  SELECT '00000000-0000-4000-8000-000000000102', 'sobre', 'texto', 'sobre', coalesce(json_extract(data, '$.title'), 'Sobre'), coalesce(json_extract(data, '$.lead'), ''),
    coalesce(json_extract(data, '$.body'), ''), json_extract(data, '$.photo'), '{}', coalesce(json_extract(data, '$.seo'), '{}'), '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z'
  FROM pages WHERE key = 'sobre';
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at)
  SELECT 'pagina', '00000000-0000-4000-8000-000000000102', lang, data, attempts, updated_at FROM translations WHERE kind = 'page' AND ref = 'sobre';
INSERT INTO paginas (id, slug, tipo, modelo, title, lead, body, foto, opcoes, seo, created_at, updated_at)
  SELECT '00000000-0000-4000-8000-000000000104', 'atuacao', 'trajetoria', 'areas', coalesce(json_extract(data, '$.title'), 'Atuacao'), coalesce(json_extract(data, '$.lead'), ''),
    coalesce(json_extract(data, '$.body'), ''), json_extract(data, '$.photo'), json_object('fim', coalesce(json_extract(data, '$.fim'), '')), coalesce(json_extract(data, '$.seo'), '{}'), '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z'
  FROM pages WHERE key = 'atuacao';
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at)
  SELECT 'pagina', '00000000-0000-4000-8000-000000000104', lang, data, attempts, updated_at FROM translations WHERE kind = 'page' AND ref = 'atuacao';
INSERT INTO paginas (id, slug, tipo, modelo, title, lead, body, foto, opcoes, seo, created_at, updated_at)
  SELECT '00000000-0000-4000-8000-000000000107', 'contato', 'contato', 'formulario', coalesce(json_extract(data, '$.title'), 'Contato'), coalesce(json_extract(data, '$.lead'), ''),
    coalesce(json_extract(data, '$.body'), ''), json_extract(data, '$.photo'), '{}', coalesce(json_extract(data, '$.seo'), '{}'), '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z'
  FROM pages WHERE key = 'contato';
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at)
  SELECT 'pagina', '00000000-0000-4000-8000-000000000107', lang, data, attempts, updated_at FROM translations WHERE kind = 'page' AND ref = 'contato';
INSERT INTO paginas (id, slug, tipo, modelo, title, lead, body, foto, opcoes, seo, created_at, updated_at)
  SELECT '00000000-0000-4000-8000-000000000108', 'privacidade', 'texto', 'simples', coalesce(json_extract(data, '$.title'), 'Privacidade'), coalesce(json_extract(data, '$.lead'), ''),
    coalesce(json_extract(data, '$.body'), ''), json_extract(data, '$.photo'), '{}', coalesce(json_extract(data, '$.seo'), '{}'), '2026-12-17T00:00:00.000Z', '2026-12-17T00:00:00.000Z'
  FROM pages WHERE key = 'privacidade';
INSERT INTO translations (kind, ref, lang, data, attempts, updated_at)
  SELECT 'pagina', '00000000-0000-4000-8000-000000000108', lang, data, attempts, updated_at FROM translations WHERE kind = 'page' AND ref = 'privacidade';
