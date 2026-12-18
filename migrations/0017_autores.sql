-- Autores das matérias. Um é o padrão: matéria sem autor (ou com autor excluído) mostra ele.
CREATE TABLE authors (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  photo TEXT,
  bio TEXT NOT NULL DEFAULT '',
  links TEXT NOT NULL DEFAULT '[]',
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
ALTER TABLE posts ADD COLUMN author_id TEXT;

-- O autor de hoje, com os links que já estão na página "site".
INSERT INTO authors (id, name, links, is_default, created_at)
SELECT '00000000-0000-4000-8000-000000000001', 'Raul el Greco', COALESCE(json_extract(data, '$.links'), '[]'), 1, '2026-12-17T00:00:00.000Z'
FROM pages WHERE key = 'site'
UNION ALL
SELECT '00000000-0000-4000-8000-000000000001', 'Raul el Greco', '[]', 1, '2026-12-17T00:00:00.000Z'
WHERE NOT EXISTS (SELECT 1 FROM pages WHERE key = 'site');
