-- Resumo curto de cada matéria escrito pela IA (aparece no acervo de notícias). NULL = ainda não feito.
ALTER TABLE posts ADD COLUMN resumo_ia TEXT;
ALTER TABLE posts ADD COLUMN resumo_tentativas INTEGER NOT NULL DEFAULT 0;
