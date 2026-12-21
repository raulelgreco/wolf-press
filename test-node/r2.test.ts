import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { PastaDeArquivos } from "../node/r2";

const dir = mkdtempSync(join(tmpdir(), "wp-r2-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("arquivos do Node imitam o R2", () => {
  const r2 = new PastaDeArquivos(dir);
  it("grava, lê inteiro e em trecho, e apaga", async () => {
    await r2.put("fontes/inter/a.woff2", new TextEncoder().encode("0123456789"), { httpMetadata: { contentType: "font/woff2" } });
    const o = await r2.get("fontes/inter/a.woff2");
    expect(new TextDecoder().decode(await o!.arrayBuffer())).toBe("0123456789");
    expect(o!.httpMetadata.contentType).toBe("font/woff2");
    const t = await r2.get("fontes/inter/a.woff2", { range: { offset: 2, length: 3 } });
    expect(await new Response(t!.body).text()).toBe("234");
    await r2.delete("fontes/inter/a.woff2");
    expect(await r2.get("fontes/inter/a.woff2")).toBeNull();
    await r2.delete("nao-existe"); // apagar o que não existe não é erro, como no R2
  });
  it("recusa chave que tenta sair da pasta", async () => {
    await expect(r2.put("../fora", new Uint8Array(1))).rejects.toThrow();
    await expect(r2.get("/etc/passwd")).rejects.toThrow();
  });
});
