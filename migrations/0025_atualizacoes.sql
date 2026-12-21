-- Histórico de atualizações feitas pelo painel (Ferramentas → Atualizações).
CREATE TABLE atualizacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  de TEXT NOT NULL,
  para TEXT NOT NULL,
  quando TEXT NOT NULL,
  resultado TEXT NOT NULL
);
