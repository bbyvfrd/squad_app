import { describe, expect, it } from "vitest";
import { client } from "./client";

// Hosted environments connect through Supabase's transaction pooler. With prepared
// statements on, the driver's COMMIT can report success while the writes are never
// stored. A direct local connection does not show it, so the setting is pinned here.
describe("database client", () => {
  it("does not use prepared statements", () => {
    expect(client.options.prepare).toBe(false);
  });
});
