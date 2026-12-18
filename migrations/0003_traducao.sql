-- Chaves de IA cadastradas no painel (cifradas com AES-256-GCM; a chave mestra fica no segredo KEK).
CREATE TABLE ai_keys (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  sealed TEXT NOT NULL,
  last4 TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Traduções automáticas. Ao editar o original, as linhas dele são apagadas e refeitas.
-- data NULL = ainda sem tradução (tentativas falharam); depois de 3 tentativas para até a próxima edição.
CREATE TABLE translations (
  kind TEXT NOT NULL CHECK (kind IN ('post', 'item', 'page')),
  ref TEXT NOT NULL,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'it', 'es')),
  data TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (kind, ref, lang)
);
