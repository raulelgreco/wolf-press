import { connect } from "cloudflare:sockets";
import { Buffer } from "node:buffer";

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");

/** Base64 de texto UTF-8, quebrado em linhas de 76 (limite do e-mail). */
const b64Linhas = (s: string) => (b64(s).match(/.{1,76}/g) ?? []).join("\r\n");
/** Tira quebras de linha: um valor com \r\n viraria um cabeçalho novo no e-mail. */
const umaLinha = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

/** Monta a mensagem (cabeçalhos + corpo) já pronta para o DATA do SMTP. */
export function montarMensagem(o: { de: string; para: string; responderPara?: string; assunto: string; texto: string; dominio: string }) {
  return [
    `From: Site ${umaLinha(o.dominio.split(".")[0] ?? o.dominio)} <${umaLinha(o.de)}>`,
    `To: <${umaLinha(o.para)}>`,
    ...(o.responderPara ? [`Reply-To: <${umaLinha(o.responderPara)}>`] : []),
    `Subject: =?UTF-8?B?${b64(umaLinha(o.assunto))}?=`,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${crypto.randomUUID()}@${o.dominio}>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64Linhas(o.texto),
  ].join("\r\n");
}

/** Envia por SMTP com TLS direto (porta 465) e login AUTH PLAIN. Lança erro se o servidor recusar algum passo. */
export async function enviarSmtp(o: { host: string; porta: number; usuario: string; senha: string; de: string; para: string; mensagem: string; dominio: string }) {
  const sock = connect({ hostname: o.host, port: o.porta }, { secureTransport: "on", allowHalfOpen: false });
  const escrever = sock.writable.getWriter();
  const ler = sock.readable.pipeThrough(new TextDecoderStream()).getReader();
  let sobra = "";
  // Lê uma resposta inteira (pode ter várias linhas "250-..."; a última é "250 ...") e confere o código.
  const resposta = async (esperado: number) => {
    for (;;) {
      const linhas = sobra.split("\r\n");
      const fim = linhas.findIndex((l) => /^\d{3} /.test(l));
      if (fim >= 0) {
        sobra = linhas.slice(fim + 1).join("\r\n");
        const codigo = Number(linhas[fim]!.slice(0, 3));
        if (codigo !== esperado) throw new Error(`SMTP: esperava ${esperado}, veio "${linhas[fim]}"`);
        return;
      }
      const { value, done } = await ler.read();
      if (done) throw new Error("SMTP: conexão fechada");
      sobra += value;
    }
  };
  const comando = async (linha: string, esperado: number) => {
    await escrever.write(new TextEncoder().encode(linha + "\r\n"));
    await resposta(esperado);
  };
  try {
    await resposta(220);
    await comando(`EHLO ${umaLinha(o.dominio)}`, 250);
    await comando(`AUTH PLAIN ${b64(`\0${o.usuario}\0${o.senha}`)}`, 235);
    await comando(`MAIL FROM:<${o.de}>`, 250);
    await comando(`RCPT TO:<${o.para}>`, 250);
    await comando("DATA", 354);
    // Linha que começa com "." ganha outro ponto (regra do SMTP); o corpo em base64 nunca começa assim.
    await comando(o.mensagem.replace(/^\./gm, "..") + "\r\n.", 250);
    await comando("QUIT", 221).catch(() => {});
  } finally {
    await sock.close().catch(() => {});
  }
}
