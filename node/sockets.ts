/**
 * Conexão da tomada Node: imita o connect() de "cloudflare:sockets" (usado no envio de e-mail, worker/email.ts).
 * secureTransport "on" = TLS direto (porta 465); "off" = conexão simples.
 */
import { connect as tcp } from "node:net";
import { Duplex } from "node:stream";
import { connect as tls } from "node:tls";

export function connect(
  endereco: { hostname: string; port: number },
  op: { secureTransport?: "on" | "off" | "starttls"; allowHalfOpen?: boolean } = {},
) {
  if (op.secureTransport === "starttls") throw new Error("starttls não é usado pelo Wolf Press");
  const s =
    op.secureTransport === "on"
      ? tls({ host: endereco.hostname, port: endereco.port, servername: endereco.hostname })
      : tcp({ host: endereco.hostname, port: endereco.port });
  const web = Duplex.toWeb(s) as { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> };
  const fechado = new Promise<void>((r) => s.once("close", () => r()));
  return {
    readable: web.readable,
    writable: web.writable,
    closed: fechado,
    close: async () => {
      s.destroy();
      await fechado;
    },
  };
}
