import { createServer } from "node:net";
import { describe, expect, it } from "vitest";
import { connect } from "../node/sockets";

describe("conexão do Node imita cloudflare:sockets", () => {
  it("lê e escreve pela conexão e fecha", async () => {
    const srv = createServer((s) => {
      s.write("220 oi\r\n");
      s.on("data", (d) => s.write(`250 ${d.toString().trim()}\r\n`));
    });
    await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
    const porta = (srv.address() as { port: number }).port;
    const sock = connect({ hostname: "127.0.0.1", port: porta }, { secureTransport: "off" });
    const ler = sock.readable.pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>).getReader();
    let txt = "";
    while (!txt.includes("220 oi")) txt += (await ler.read()).value;
    await sock.writable.getWriter().write(new TextEncoder().encode("EHLO x\r\n"));
    while (!txt.includes("250 EHLO x")) txt += (await ler.read()).value;
    await sock.close();
    srv.close();
    expect(txt).toBe("220 oi\r\n250 EHLO x\r\n");
  });
});
