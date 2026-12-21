// Lança uma versão do Wolf Press (no computador do dono):  pnpm lancar 1.0.0
// 1. confere que tudo está registrado no git e que a versão é mais nova; 2. roda as suítes; 3. monta os pacotes
// (Cloudflare = código-fonte; Node = site montado + servidor); 4. pede a senha da chave e assina o versao.json;
// 5. só depois de você escrever "sim": marca a versão no git e publica no GitHub (versão publicada com os 3 arquivos).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { abrirChave, assinarTexto } from "./assinatura.mjs";
import { unzipSync } from "fflate";
import { arquivosDoPacoteNode, montarZip, pacoteCloudflare, resumoDoPacote } from "./pacotes.mjs";
import { perguntarSenha } from "./senha-oculta.mjs";

const versao = process.argv[2] ?? "";
const sair = (msg) => {
  console.error(msg);
  process.exit(1);
};
if (!/^\d+\.\d+\.\d+$/.test(versao)) sair("Uso: pnpm lancar 1.2.3");
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const n = (v) => v.split(".").map(Number);
const [a, b] = [n(versao), n(pkg.version ?? "0.0.0")];
if ((a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) <= 0) sair(`A versão precisa ser mais nova que ${pkg.version ?? "0.0.0"}.`);
const git = (...l) => execFileSync("git", l, { encoding: "utf8" }).trim();
if (git("status", "--porcelain")) sair("Há mudanças não registradas no git. Faça o commit antes de lançar.");
if (git("branch", "--show-current") !== "main") sair("Lance a partir do ramo main.");
const arqChave = join(homedir(), ".wolf-press", "chave-assinatura.json");
if (!existsSync(arqChave)) sair("Falta a chave de assinatura: rode `pnpm chave-assinatura` uma vez.");

const rodar = (cmd, l) => execFileSync(cmd, l, { stdio: "inherit" });
// Os pacotes já levam a versão nova (o site lê a versão instalada do package.json). Se não publicar, volta o arquivo.
let publicado = false;
const ARQ_VERSAO = "worker/versao.ts";
process.on("exit", () => publicado || execFileSync("git", ["checkout", "--", "package.json", ARQ_VERSAO]));
pkg.version = versao;
writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\n");
writeFileSync(ARQ_VERSAO, readFileSync(ARQ_VERSAO, "utf8").replace(/VERSAO_INSTALADA = "[^"]*"/, `VERSAO_INSTALADA = "${versao}"`));
console.log("→ testes nas duas tomadas");
rodar("pnpm", ["test"]);
rodar("pnpm", ["test:node"]);
console.log("→ montando");
rodar("pnpm", ["build"]);
rodar("pnpm", ["build:node"]);

const pasta = join("dist-versoes", versao);
mkdirSync(pasta, { recursive: true });
const listar = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? listar(join(d, f)) : [join(d, f)]));
const todos = ["build", "migrations"].flatMap(listar).concat(["package.json", "README.md", "LICENSE"].filter(existsSync));
const zipNode = montarZip({
  ...Object.fromEntries(arquivosDoPacoteNode(versao, todos).map(([no, de]) => [no, readFileSync(de)])),
  // Primeira instalação: o pacote já aponta para a própria versão.
  "versoes/atual": new TextEncoder().encode(versao),
});
const fonte = unzipSync(new Uint8Array(execFileSync("git", ["archive", "--format=zip", "HEAD"], { maxBuffer: 512 * 1024 * 1024 })));
for (const c of Object.keys(fonte)) if (c.endsWith("/")) delete fonte[c];
fonte[ARQ_VERSAO] = readFileSync(ARQ_VERSAO);
const { zip: zipCf, arquivos } = pacoteCloudflare(fonte, versao);
const pacotes = {
  node: resumoDoPacote(`wolf-press-${versao}-node.zip`, zipNode),
  cloudflare: { ...resumoDoPacote(`wolf-press-${versao}-cloudflare.zip`, zipCf), arquivos },
};
writeFileSync(join(pasta, pacotes.node.arquivo), zipNode);
writeFileSync(join(pasta, pacotes.cloudflare.arquivo), zipCf);

const anterior = git("tag", "--list", "v*", "--sort=-v:refname").split("\n")[0];
const notas = git("log", "--no-merges", "--pretty=- %s", ...(anterior ? [`${anterior}..HEAD`] : ["-30"]));
const conteudo = JSON.stringify({ versao, data: new Date().toISOString().slice(0, 10), notas, pacotes });
const privada = await abrirChave(JSON.parse(readFileSync(arqChave, "utf8")), await perguntarSenha("Senha da chave de assinatura: "));
writeFileSync(join(pasta, "versao.json"), JSON.stringify({ conteudo, assinatura: await assinarTexto(privada, conteudo) }, null, 2));
console.log(`\nVersão ${versao} montada e assinada em ${pasta}:\n${notas}\n`);

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ok = (await rl.question(`Publicar a versão ${versao} no GitHub (raulelgreco/wolf-press)? Escreva sim: `)).trim().toLowerCase() === "sim";
rl.close();
if (!ok) sair("Nada foi publicado. Os pacotes ficaram em " + pasta);
rodar("git", ["commit", "-q", "-m", `Versão ${versao}`, "--", "package.json", ARQ_VERSAO]);
rodar("git", ["tag", "-a", `v${versao}`, "-m", `Versão ${versao}`]);
rodar("git", ["push", "origin", "main", `v${versao}`]);
rodar("gh", ["release", "create", `v${versao}`, "--title", `Wolf Press ${versao}`, "--notes", notas, join(pasta, pacotes.node.arquivo), join(pasta, pacotes.cloudflare.arquivo), join(pasta, "versao.json")]);
publicado = true;
console.log(`Versão ${versao} publicada.`);
