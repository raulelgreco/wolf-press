-- Contas com senha (além do Google) e níveis: admin > editor > organizador > autor.
-- confirmado: e-mail conferido (link do e-mail ou Google). As contas que já existem entraram por um dos dois.
ALTER TABLE contas ADD COLUMN senha_hash TEXT;
ALTER TABLE contas ADD COLUMN confirmado INTEGER NOT NULL DEFAULT 0;
ALTER TABLE contas ADD COLUMN papel TEXT NOT NULL DEFAULT 'autor';
UPDATE contas SET confirmado = 1;
