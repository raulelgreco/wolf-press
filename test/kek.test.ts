import { describe, expect, it } from "vitest";
import { importKek, open, seal } from "../worker/aead";

describe("chave mestra (KEK)", () => {
  it("aceita 32 bytes em base64 (como hoje) e também uma frase longa digitada no botão de implantar", async () => {
    for (const k of ["A".repeat(43) + "=", "uma frase longa e aleatória que ninguém adivinha 2026"]) {
      const kek = await importKek(k);
      const s = await seal(kek, new TextEncoder().encode("segredo"), "aad");
      expect(new TextDecoder().decode(await open(await importKek(k), s, "aad"))).toBe("segredo");
    }
  });
  it("recusa vazia ou curta", async () => {
    await expect(importKek(undefined)).rejects.toThrow();
    await expect(importKek("curta-demais")).rejects.toThrow(/32/);
  });
});
