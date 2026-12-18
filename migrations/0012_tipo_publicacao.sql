-- Publicações: tipo de cada item da antiga seção Artigos (artigo, evento, livro, capitulo, academico).
ALTER TABLE items ADD COLUMN tipo TEXT NOT NULL DEFAULT '';
UPDATE items SET tipo = 'artigo' WHERE kind = 'artigo';
