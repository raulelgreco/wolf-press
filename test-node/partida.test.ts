import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const raiz = mkdtempSync(join(tmpdir(), "wp-partida-"));
afterAll(() => rmSync(raiz, { recursive: true, force: true }));
const versao = (v: string, codigo: string) => {
  mkdirSync(join(raiz, "versoes", v, "build", "node"), { recursive: true });
  writeFileSync(join(raiz, "versoes", v, "build", "node", "servidor.mjs"), codigo);
};
const ligar = () => spawnSync(process.execPath, [resolve("node/partida.mjs")], { cwd: raiz, env: { ...process.env, WOLF_RAIZ: raiz, WOLF_ESPERA_MS: "1500" }, encoding: "utf8" });

describe("arquivo de partida estável", () => {
  // Versão boa: avisa que ligou e grava onde estão os dados; depois sai (no teste) para o processo terminar.
  versao("1.0.0", `globalThis.__wolfPressLigado?.(); import("node:fs").then(f => { f.writeFileSync(process.env.WOLF_RAIZ + "/ligou.txt", "1.0.0 " + process.env.WOLF_DADOS); setTimeout(() => process.exit(0), 50); });`);
  versao("2.0.0", `throw new Error("versão quebrada");`);
  versao("3.0.0", `/* nunca avisa que ligou */ setInterval(() => {}, 1000);`);

  it("versão nova que quebra ao ligar: volta para a anterior e sai com erro (o gerenciador religa)", () => {
    writeFileSync(join(raiz, "versoes", "atual"), "2.0.0");
    writeFileSync(join(raiz, "versoes", "anterior"), "1.0.0");
    const r = ligar();
    expect(r.status).toBe(1);
    expect(readFileSync(join(raiz, "versoes", "atual"), "utf8")).toBe("1.0.0");
    expect(r.stderr).toMatch(/voltando para a 1\.0\.0/);
  });

  it("versão que não fica pronta a tempo também volta", () => {
    writeFileSync(join(raiz, "versoes", "atual"), "3.0.0");
    writeFileSync(join(raiz, "versoes", "anterior"), "1.0.0");
    expect(ligar().status).toBe(1);
    expect(readFileSync(join(raiz, "versoes", "atual"), "utf8")).toBe("1.0.0");
  });

  it("versão boa liga com os dados na pasta da instalação", () => {
    const r = ligar();
    expect(r.status).toBe(0);
    expect(readFileSync(join(raiz, "ligou.txt"), "utf8")).toBe(`1.0.0 ${join(raiz, "dados")}`);
  });
});
