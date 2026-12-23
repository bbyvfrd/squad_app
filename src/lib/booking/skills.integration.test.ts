// src/lib/booking/skills.integration.test.ts
import { afterAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
vi.mock("server-only", () => ({}));

import { client, db } from "@/lib/db/client";
import { clientSportSkills } from "@/lib/db/schema";
import { createUser, gameInput } from "./booking.fixtures";
import { createGame } from "./games";
import { getGameDetail } from "./reads";
import { setSportSkill } from "./skills";

afterAll(async () => {
  await client.end();
});

describe("setSportSkill", () => {
  it("upserts one level per sport and shows up as viewerLevel", async () => {
    const player = await createUser("Skill Player");
    await setSportSkill(player, "football", "beginner");
    await setSportSkill(player, "football", "amateur");
    const rows = await db
      .select()
      .from(clientSportSkills)
      .where(eq(clientSportSkills.profileId, player));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.skillLevel).toBe("amateur");

    const org = await createUser("Skill Org");
    const { id } = await createGame(org, gameInput({ sport: "football" }));
    expect((await getGameDetail(player, id)).viewerLevel).toBe("amateur");
  });
});
