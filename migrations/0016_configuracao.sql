-- Configuração feita no painel (worker/config.ts). Valores do raulelgreco.com.br: exatamente o que estava no código.
CREATE TABLE config (
  key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT INTO config (key, data, updated_at) VALUES
  ('aparencia', '{"cores":{"papel":"#fafbf0","creme":"#e9ebbf","terra":"#5a4e3c","terraEscura":"#3b3327","mar":"#418e8e","marEscuro":"#2d6969","lima":"#c4d428","limaClara":"#d8e472"},"fontes":{"titulos":"bricolage","texto":"literata","marca":"rajdhani"},"logo":{"simbolo":"λ","imagem":null},"emblema":"lobo","icone":null,"mascote":"lobo"}', '2026-12-17T00:00:00.000Z'),
  ('rodape', '{"credito":{"ligado":true,"nome":"Agenzia Italia","link":"https://agenziaitalia.com.br/","logo":"agenzia"}}', '2026-12-17T00:00:00.000Z'),
  ('idiomas', '{"ativos":["en","it","es"]}', '2026-12-17T00:00:00.000Z'),
  ('email', '{"smtpHost":"","smtpUser":"","avisoPara":""}', '2026-12-17T00:00:00.000Z');
