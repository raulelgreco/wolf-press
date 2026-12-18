-- Contagem de leituras para o bloco "Mais lidas".
ALTER TABLE posts ADD COLUMN views INTEGER NOT NULL DEFAULT 0;
CREATE INDEX posts_views ON posts (published, views DESC);
