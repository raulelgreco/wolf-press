-- Biblioteca de imagens: nome do arquivo enviado e texto alternativo (descrição para quem não vê a imagem).
ALTER TABLE media ADD COLUMN name TEXT NOT NULL DEFAULT '';
ALTER TABLE media ADD COLUMN alt TEXT NOT NULL DEFAULT '';
