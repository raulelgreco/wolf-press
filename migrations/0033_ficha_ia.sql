-- Ficha de cada matéria para as IAs que leem o site (llms.txt e /materias/<slug>.md), escrita pela IA do painel ao publicar.
-- JSON {"sobre": "...", "pontos": [...], "perguntas": [...]}. NULL = ainda não feita.
ALTER TABLE posts ADD COLUMN ficha_ia TEXT;
ALTER TABLE posts ADD COLUMN ficha_tentativas INTEGER NOT NULL DEFAULT 0;
