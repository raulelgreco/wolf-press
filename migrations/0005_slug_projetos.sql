-- Endereço amigável dos projetos (/projetos/eureka42). Vazio = usa o id.
ALTER TABLE items ADD COLUMN slug TEXT NOT NULL DEFAULT '';
