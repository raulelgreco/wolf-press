-- Tema (filosofia | tecnologia) e subtema de cada matéria. Chaves em app/temas.ts.
ALTER TABLE posts ADD COLUMN tema TEXT;
ALTER TABLE posts ADD COLUMN subtema TEXT;
