-- Assunto escolhido no formulário de contato (palestra, parceria...). Mensagens antigas ficam como 'contato'.
ALTER TABLE messages ADD COLUMN subject TEXT NOT NULL DEFAULT 'contato';
