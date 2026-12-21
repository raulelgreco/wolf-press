-- Histórico de atualizações feitas pelo painel (Ferramentas → Atualizações).
-- volta (Cloudflare): commit da cópia no GitHub antes desta atualização, para o botão Voltar.
CREATE TABLE atualizacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  de TEXT NOT NULL,
  para TEXT NOT NULL,
  quando TEXT NOT NULL,
  resultado TEXT NOT NULL,
  volta TEXT
);
