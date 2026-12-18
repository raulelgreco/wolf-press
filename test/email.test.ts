import { describe, expect, it } from "vitest";
import { montarMensagem } from "../worker/email";

describe("montarMensagem", () => {
  it("não deixa o visitante criar cabeçalhos e codifica acentos", () => {
    const m = montarMensagem({ de: "a@x.com", para: "b@x.com", responderPara: "v@x.com\r\nBcc: alvo@y.com", assunto: "Olá\r\nBcc: z", texto: "Mensagem ção", dominio: "x.com" });
    const cabecalhos = m.split("\r\n\r\n")[0]!;
    expect(cabecalhos).not.toMatch(/^Bcc:/m);
    expect(cabecalhos).toContain("Subject: =?UTF-8?B?");
    expect(Buffer.from(m.split("\r\n\r\n")[1]!, "base64").toString("utf8")).toBe("Mensagem ção");
  });

  it("o remetente leva o nome do site de cada instalação", () => {
    const m = montarMensagem({ de: "a@cliente.com.br", para: "b@x.com", responderPara: "v@x.com", assunto: "Oi", texto: "T", dominio: "cliente.com.br" });
    expect(m).toContain("From: Site cliente <a@cliente.com.br>");
  });
});
