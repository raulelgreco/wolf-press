-- Curtidas das matérias (número real; o público vê o número da escala em worker/estatisticas.ts).
ALTER TABLE posts ADD COLUMN curtidas INTEGER NOT NULL DEFAULT 0;
ALTER TABLE posts ADD COLUMN compartilhamentos INTEGER NOT NULL DEFAULT 0;

-- Estatísticas de visitas, somadas por dia. Sem IP e sem cookie: só contadores.
-- paginas = páginas vistas; entradas = visitas (primeira página de cada visita, com a origem dela).
CREATE TABLE visitas (
  dia TEXT NOT NULL,
  caminho TEXT NOT NULL,
  origem TEXT NOT NULL,
  pais TEXT NOT NULL,
  aparelho TEXT NOT NULL,
  paginas INTEGER NOT NULL DEFAULT 0,
  entradas INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (dia, caminho, origem, pais, aparelho)
);
