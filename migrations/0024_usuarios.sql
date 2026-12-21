-- Usuários do painel. O primeiro administrador vem das variáveis antigas (ADMIN_EMAIL e ADMIN_PASSWORD_HASH)
-- no primeiro login (worker/usuarios.ts); depois disso, as variáveis deixam de valer para o login.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  papel TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
-- Dono da sessão (as sessões antigas ficam sem dono e valem para o primeiro administrador).
ALTER TABLE sessions ADD COLUMN user_id TEXT;
