-- Fase B5: fontes do Google copiadas para o site e temas de aparência (cores, fontes, fundo e prévia).
CREATE TABLE fontes (
  id TEXT PRIMARY KEY,
  familia TEXT NOT NULL,
  categoria TEXT NOT NULL,
  arquivos TEXT NOT NULL DEFAULT '[]',
  criado TEXT NOT NULL
);

CREATE TABLE temas (
  id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  autor TEXT NOT NULL DEFAULT '',
  versao TEXT NOT NULL DEFAULT '',
  descricao TEXT NOT NULL DEFAULT '',
  dados TEXT NOT NULL,
  previa TEXT,
  fundo TEXT,
  origem TEXT NOT NULL CHECK (origem IN ('wolf', 'wordpress', 'pronto', 'anterior')),
  criado TEXT NOT NULL
);

-- Três temas prontos (não ativos). As fontes do Google só são baixadas ao ativar.
INSERT INTO temas (id, nome, autor, versao, descricao, dados, origem, criado) VALUES
('00000000-0000-4000-8000-000000000301', 'Clássico', 'Wolf Press', '1.0', 'Serifas elegantes, papel quente e vermelho tijolo. Bom para revistas, escritórios e editoras.',
 '{"cores":{"papel":"#fbf8f1","creme":"#efe6d6","terra":"#4a4037","terraEscura":"#231d17","mar":"#8a3b2b","marEscuro":"#6b2a1e","lima":"#c9a227","limaClara":"#ead9a0"},"fontes":{"titulos":"Playfair Display","texto":"Source Serif 4","marca":"Playfair Display"}}',
 'pronto', '2026-12-20T00:00:00.000Z'),
('00000000-0000-4000-8000-000000000302', 'Moderno', 'Wolf Press', '1.0', 'Branco limpo, azul vivo e letras sem serifa. Bom para empresas, tecnologia e serviços.',
 '{"cores":{"papel":"#ffffff","creme":"#eef1f5","terra":"#3f4652","terraEscura":"#111827","mar":"#2563eb","marEscuro":"#1d4ed8","lima":"#5eead4","limaClara":"#ccfbf1"},"fontes":{"titulos":"Space Grotesk","texto":"Inter","marca":"Space Grotesk"}}',
 'pronto', '2026-12-20T00:00:00.000Z'),
('00000000-0000-4000-8000-000000000303', 'Noturno', 'Wolf Press', '1.0', 'Fundo escuro, texto claro e detalhes dourados. Bom para portfólios, música e fotografia.',
 '{"cores":{"papel":"#14161a","creme":"#22262e","terra":"#c9ced6","terraEscura":"#f3f4f6","mar":"#7cb7ff","marEscuro":"#a9d0ff","lima":"#7a6000","limaClara":"#4a3b00"},"fontes":{"titulos":"DM Serif Display","texto":"DM Sans","marca":"DM Serif Display"}}',
 'pronto', '2026-12-20T00:00:00.000Z');
