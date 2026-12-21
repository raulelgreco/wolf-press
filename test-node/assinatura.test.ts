import { describe, expect, it } from "vitest";
import { abrirChave, assinarTexto, novaChave } from "../scripts/assinatura.mjs";
import { verificarVersao } from "../worker/versoes";

describe("chave de assinatura do dono", () => {
  it("cria a chave protegida por senha; só abre com a senha certa; assinatura confere no servidor", async () => {
    const { arquivo, publica } = await novaChave("senha-muito-forte-1");
    expect(JSON.stringify(arquivo)).not.toContain("PRIVATE"); // a chave privada nunca fica em texto claro
    await expect(abrirChave(arquivo, "errada")).rejects.toThrow(/senha/i);
    const privada = await abrirChave(arquivo, "senha-muito-forte-1");
    const conteudo = JSON.stringify({ versao: "1.0.0", data: "2026-12-21", notas: "Primeira", pacotes: {} });
    const assinatura = await assinarTexto(privada, conteudo);
    expect((await verificarVersao({ conteudo, assinatura }, [publica])).versao).toBe("1.0.0");
  });
  it("recusa senha curta", async () => {
    await expect(novaChave("curta")).rejects.toThrow(/12/);
  });
});
