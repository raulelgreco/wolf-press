// Embute as mudanças de banco (migrations/*.sql) no servidor, para o próprio site aplicá-las depois de uma
// atualização, sem comando no Terminal. Roda no `pnpm build`; o teste test/migracoes.test.ts confere se está em dia.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const lista = readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort();
const corpo = lista.map((nome) => `  { nome: ${JSON.stringify(nome)}, sql: ${JSON.stringify(readFileSync(`migrations/${nome}`, "utf8"))} },`).join("\n");
writeFileSync("worker/migracoes-embutidas.ts", `// Gerado por scripts/gerar-migracoes.mjs (pnpm build). Não edite à mão.\nexport const MIGRACOES_SQL: { nome: string; sql: string }[] = [\n${corpo}\n];\n`);
console.log(`${lista.length} mudanças de banco embutidas.`);
