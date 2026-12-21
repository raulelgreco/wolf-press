interface Env {
  ADMIN_PASSWORD_HASH?: string;
  /** Código de instalação (prova do dono no assistente /instalar); criado pelo instalador. */
  CODIGO_INSTALACAO?: string;
  /** Só na tomada Node com arquivo de partida: aplica o pacote de uma versão (node/atualizar.ts). */
  ATUALIZAR?: (versao: string, pacote: { arquivo: string; tamanho: number; sha256: string }) => Promise<void>;
  /** Chave mestra (base64 de 32 bytes) que cifra as chaves de IA. */
  KEK?: string;
  /** Senha SMTP da conta SMTP_USER (wrangler secret put SMTP_PASS). Sem ela, o contato não manda e-mail. */
  SMTP_PASS?: string;
}
