-- Dados do autor na inscrição e entrada pela Microsoft e pelo ORCID.
-- orcid_sub / microsoft_sub: quem a conta é no provedor (só gravado depois de confirmar o e-mail).
-- orcid: o ORCID que a pessoa informa no cadastro (dado do perfil; não serve para entrar).
ALTER TABLE contas ADD COLUMN microsoft_sub TEXT;
ALTER TABLE contas ADD COLUMN orcid_sub TEXT;
ALTER TABLE contas ADD COLUMN cpf TEXT NOT NULL DEFAULT '';
ALTER TABLE contas ADD COLUMN telefone TEXT NOT NULL DEFAULT '';
ALTER TABLE contas ADD COLUMN instituicao TEXT NOT NULL DEFAULT '';
ALTER TABLE contas ADD COLUMN titulacao TEXT NOT NULL DEFAULT '';
ALTER TABLE contas ADD COLUMN lattes TEXT NOT NULL DEFAULT '';
ALTER TABLE contas ADD COLUMN orcid TEXT NOT NULL DEFAULT '';
ALTER TABLE contas ADD COLUMN termos_em TEXT;
CREATE UNIQUE INDEX contas_microsoft ON contas (microsoft_sub) WHERE microsoft_sub IS NOT NULL;
CREATE UNIQUE INDEX contas_orcid ON contas (orcid_sub) WHERE orcid_sub IS NOT NULL;
-- Link do e-mail que, ao ser aberto, liga a conta ao provedor: {"provedor","sub","nome"}.
ALTER TABLE contas_links ADD COLUMN liga TEXT;
