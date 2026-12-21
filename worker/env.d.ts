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
  /** Entrar com o Google nas contas de autor (projeto do próprio site no Google Cloud). Sem os dois, só o link no e-mail. */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Entrar com a Microsoft (aplicativo no Microsoft Entra, contas pessoais e de organizações). */
  MICROSOFT_CLIENT_ID?: string;
  MICROSOFT_CLIENT_SECRET?: string;
  /** Entrar com o ORCID (credenciais da API pública do ORCID). */
  ORCID_CLIENT_ID?: string;
  ORCID_CLIENT_SECRET?: string;
  /** Mercado Pago (pagamento dos autores aprovados nas chamadas): token de acesso e segredo da assinatura dos avisos. */
  MP_ACCESS_TOKEN?: string;
  /** Qualquer valor: o site inteiro fica fora dos buscadores (robots.txt e x-robots-tag). Para site em teste. */
  ESCONDER_DOS_BUSCADORES?: string;
  MP_WEBHOOK_SECRET?: string;
}
