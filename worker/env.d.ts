interface Env {
  ADMIN_PASSWORD_HASH?: string;
  /** Código de instalação (prova do dono no assistente /instalar); criado pelo instalador. */
  CODIGO_INSTALACAO?: string;
  /** Chave mestra (base64 de 32 bytes) que cifra as chaves de IA. */
  KEK?: string;
  /** Senha SMTP da conta SMTP_USER (wrangler secret put SMTP_PASS). Sem ela, o contato não manda e-mail. */
  SMTP_PASS?: string;
}
