import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/game/game";
import { regions } from "../src/game/geography";
import { idle, siteSize } from "../src/game/world";

test("both factions start with the same jobs and a single available worker on every map", () => {
  for (const region of regions)
    for (const [i, terrain] of (
      ["plain", "quarry", "open", "groves"] as const
    ).entries()) {
      const w = new Game({
        region,
        seed: 214 + i * 137,
        terrain,
        rivals: i % 2 === 1,
        ...(i === 2 ? { table: "duel" } : {}),
      });
      for (const s of [1, 2] as const) {
        const workers = w.units.filter(
          (e) => e.side === s && e.kind === "worker",
        );
        const jobs = workers.map((e) =>
          idle(e) ? "idle" : w.item(e.orders[0].target)?.kind,
        );
        assert.deepEqual(
          jobs,
          [
            "field",
            "field",
            "field",
            "fruit",
            "fruit",
            "tree",
            "tree",
            "idle",
            "ore",
          ],
          region + " " + s + " " + terrain,
        );
        for (const e of workers) {
          const to = w.item(e.orders[0]?.target);
          if (to)
            assert(
              w.nav.canApproach(
                e,
                to,
                s,
                to.kind === "field" ? 0 : siteSize(to),
                0.79,
              ),
              region + " " + s + " " + terrain + " " + e.id + " " + to.kind,
            );
        }
      }
    }
});
