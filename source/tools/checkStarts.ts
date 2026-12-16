/** Sample seeding and navigation using the same simulation as the game. */
import assert from "node:assert/strict";
import { Game } from "../src/game/game";
import { regions } from "../src/game/geography";
import { idle, siteSize } from "../src/game/world";
import { dist } from "../src/game/land";

let starts = 0,
  maxDistance = 0;
const count = Number(process.argv[2] ?? 80);
assert(Number.isSafeInteger(count) && count > 0);
for (const region of regions)
  for (let i = 0; i < count; i++) {
    const terrain = (["plain", "quarry", "open", "groves"] as const)[i % 4];
    const w = new Game({
      region,
      seed: 214 + i * 137,
      terrain,
      rivals: i % 4 === 1,
      ...(i % 4 === 2 ? { table: "duel" as const } : {}),
    });
    starts++;
    for (const s of [1, 2] as const) {
      const crew = w.units.filter((e) => e.side === s && e.kind === "worker");
      assert.equal(crew.length, 9);
      for (const [j, e] of crew.entries()) {
        const to = w.item(e.orders[0]?.target);
        const k = idle(e) ? "idle" : to?.kind;
        const expected = [
          "field",
          "field",
          "field",
          "fruit",
          "fruit",
          "tree",
          "tree",
          "idle",
          "ore",
        ][j];
        const context = [region, s, i, terrain, e.id].join(" ");
        assert.equal(k, expected, context);
        if (to) {
          assert(
            w.nav.canApproach(
              e,
              to,
              s,
              to.kind === "field" ? 0 : siteSize(to),
              to.kind === "field" ? 0.5 : 0.79,
            ),
            context,
          );
          maxDistance = Math.max(dist(e, to), maxDistance);
        }
      }
    }
  }
console.log({ starts, workers: starts * 18, maxDistance });
