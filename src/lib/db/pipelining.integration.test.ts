import net from "node:net";
import postgres from "postgres";
import { afterAll, beforeAll, expect, it } from "vitest";
import { config } from "@/lib/config";
import { connection } from "./client";

// Hosted environments connect through Supabase's transaction pooler, which gives a server
// connection back when one query is answered. A query already sent behind it is lost: its page
// never finishes loading, or it gets the answer to someone else's query. The local database has
// no pooler, so this watches the wire instead: nothing may be sent before the last answer.

const db = new URL(config.databaseUrl);
let early = 0; // messages sent while an answer was still due
let relay: net.Server;

// Calls `each` with the type of every message in one direction of a connection.
function messages(each: (type: string) => void, startup: boolean) {
  let buffer = Buffer.alloc(0);
  let first = startup; // a client's first message has a length and no type
  return (chunk: Buffer) => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
      const head = first ? 0 : 1;
      if (buffer.length < head + 4) return;
      const size = head + buffer.readInt32BE(head);
      if (buffer.length < size) return;
      if (!first) each(String.fromCharCode(buffer[0]));
      first = false;
      buffer = buffer.subarray(size);
    }
  };
}

beforeAll(async () => {
  relay = net.createServer((app) => {
    const server = net.connect(Number(db.port), db.hostname);
    let due = 0;
    const sent = messages((type) => {
      if (due > 0) early++;
      if (type === "Q" || type === "S") due++; // Query or Sync: the server answers with "Z"
    }, true);
    const answered = messages((type) => {
      if (type === "Z") due--;
    }, false);
    app.on("data", (chunk: Buffer) => (sent(chunk), server.write(chunk)));
    server.on("data", (chunk: Buffer) => (answered(chunk), app.write(chunk)));
    for (const [from, to] of [
      [app, server],
      [server, app],
    ]) {
      from.on("close", () => to.destroy());
      from.on("error", () => to.destroy());
    }
  });
  await new Promise<void>((done) => relay.listen(0, "127.0.0.1", done));
});

afterAll(() => {
  relay.close();
});

it("never sends a query before the one ahead of it is answered", async () => {
  const url = new URL(db);
  url.port = String((relay.address() as net.AddressInfo).port);
  const sql = postgres(url.href, connection);
  try {
    // More at once than there are connections. Those without a parameter are the ones the
    // driver would send others behind.
    const answers = await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        i % 4 === 0
          ? sql.begin(async (tx) => (await tx`select ${i}::int as n`)[0].n)
          : i % 2 === 0
            ? sql`select ${i}::int as n`.then(([row]) => row.n)
            : sql.unsafe(`select ${i} as n from pg_sleep(0.01)`).then(([row]) => row.n),
      ),
    );
    expect(answers).toEqual(Array.from({ length: 40 }, (_, i) => i));
    expect(early).toBe(0);
  } finally {
    await sql.end();
  }
});
