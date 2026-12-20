-- Detalhes do anexo como no WordPress: legenda e descrição (o título é a coluna name).
ALTER TABLE media ADD COLUMN legenda TEXT NOT NULL DEFAULT '';
ALTER TABLE media ADD COLUMN descricao TEXT NOT NULL DEFAULT '';
