-- Configuração feita no painel (worker/config.ts). Começa vazia: vale CONFIG_PADRAO (app/config-padrao.ts).
CREATE TABLE config (
  key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
