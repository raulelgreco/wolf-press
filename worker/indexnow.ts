/**
 * IndexNow: ao publicar ou editar uma matéria, o site avisa o Bing (e quem mais usa o protocolo) na hora,
 * em vez de esperar o robô passar. A chave é criada uma vez e servida em /<chave>.txt, como o protocolo pede.
 */

export async function chaveIndexNow(db: D1Database, criar = true) {
  const r = await db.prepare("SELECT data FROM config WHERE key = 'indexnow'").first<{ data: string }>();
  if (r) return (JSON.parse(r.data) as { chave: string }).chave;
  if (!criar) return null;
  const chave = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  await db.prepare("INSERT OR IGNORE INTO config (key, data, updated_at) VALUES ('indexnow', ?, ?)").bind(JSON.stringify({ chave }), new Date().toISOString()).run();
  return chaveIndexNow(db, false);
}

/** Só avisa site público de verdade (https, fora do computador local, não escondido dos buscadores). */
export async function avisarIndexNow(env: Env, base: string, urls: string[]) {
  if (env.ESCONDER_DOS_BUSCADORES || !/^https:\/\//.test(base) || /^https:\/\/(localhost|127\.0\.0\.1)/.test(base) || !urls.length) return;
  const chave = await chaveIndexNow(env.DB);
  const r = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(base).host, key: chave, keyLocation: `${base}/${chave}.txt`, urlList: urls }),
  }).catch(() => null);
  if (r && !r.ok && r.status !== 202) console.warn(`IndexNow: resposta ${r.status}`);
}
