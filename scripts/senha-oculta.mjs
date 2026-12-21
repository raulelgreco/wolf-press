// Pergunta uma senha no Terminal sem mostrar o que é digitado.
export function perguntarSenha(pergunta) {
  return new Promise((ok, falha) => {
    const ent = process.stdin;
    if (!ent.isTTY) return falha(new Error("Rode este comando num Terminal (a senha é digitada por você)."));
    process.stdout.write(pergunta);
    ent.setRawMode(true);
    ent.resume();
    let s = "";
    const tecla = (b) => {
      for (const ch of b.toString("utf8")) {
        if (ch === "\r" || ch === "\n") {
          ent.setRawMode(false);
          ent.pause();
          ent.off("data", tecla);
          process.stdout.write("\n");
          return ok(s);
        }
        if (ch === "\u0003") process.exit(1); // Ctrl+C
        if (ch === "\u007f") s = s.slice(0, -1);
        else s += ch;
      }
    };
    ent.on("data", tecla);
  });
}
