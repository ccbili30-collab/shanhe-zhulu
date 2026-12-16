import { test } from "node:test";
import assert from "node:assert/strict";
import {
  boardFor,
  regions,
  cityTurn,
  entryYaw,
  subtitle,
  terrainNote,
} from "../src/game/geography";
import { Game } from "../src/game/game";
import { Chronicle, Replay, fingerprint } from "../src/game/chronicle";
import { index } from "../src/game/land";
import { mission } from "../src/game/match";
import { validateTape } from "../src/hud/vault";
import { opening, standard, settings } from "../src/network/protocol";
import { screenGame } from "../src/network/project";
import { Foundations } from "../src/view/lanes";

for (const region of regions)
  test(
    "exchange starting cities without changing terrain or resampling resources in " +
      region,
    () => {
      const normal = boardFor(region),
        flipped = boardFor(region, true);
      assert.equal(normal, boardFor(region, false));
      assert.equal(flipped, boardFor(region, true));
      assert.equal(flipped.HOME, normal.RIVAL);
      assert.equal(flipped.RIVAL, normal.HOME);
      assert.equal(flipped.places[0], flipped.HOME);
      assert.equal(flipped.places[4], flipped.RIVAL);
      assert.equal(normal.places[0], normal.HOME);
      assert.equal(normal.places[4], normal.RIVAL);
      assert.equal(flipped.water, normal.water);
      assert.equal(flipped.dem, normal.dem);
      assert.equal(flipped.pathway, normal.pathway);
      assert.equal(cityTurn(normal, 0), cityTurn(flipped, 1));
      assert.equal(cityTurn(normal, 1), cityTurn(flipped, 0));
      assert(Number.isFinite(entryYaw(flipped)));
      assert(subtitle(flipped).includes(flipped.HOME.name));
      assert(terrainNote(flipped).includes(flipped.HOME.name));
      const before = new Foundations(),
        after = new Foundations();
      before.plan(normal);
      after.plan(flipped);
      assert.deepEqual(before.first.value, after.second.value);
      assert.deepEqual(before.second.value, after.first.value);
      for (const mode of ["rule", "river"] as const) {
        const options = {
          region,
          mode,
          seed: 214,
          opening: mode === "rule" ? 0 : 2,
          table: "duel" as const,
          difficulty: "learn" as const,
        };
        const a = new Game(options),
          b = new Game({ ...options, swapStarts: true });
        assert.equal(b.geo, flipped);
        assert.equal(b.nav.land, b.geo);
        const resources = (w: Game) =>
          [...w.nodes.values()].map((n) => [n.id, n.kind, n.x, n.z, n.left]);
        assert.deepEqual(resources(a), resources(b));
        for (const w of [a, b])
          for (const n of w.nodes.values()) {
            if (w.visible(n)) assert.equal(n.observed, n.left);
            if (!w.known(n)) assert.equal(n.observed, undefined);
          }
        assert.deepEqual(a.beacons, b.beacons);
        assert.deepEqual(a.towns, b.towns);
        assert.deepEqual(
          a.people.map((e) => [e.kind, e.turn, e.x, e.z, e.side]),
          b.people.map((e) => [e.kind, e.turn, e.x, e.z, 3 - e.side]),
        );
        assert(a.visible(a.geo.HOME));
        assert(b.visible(b.geo.HOME));
        assert(!b.visible(a.geo.HOME));
        assert(!a.visible(b.geo.HOME));
        for (const e of b.structures.filter((q) => q.kind === "gate")) {
          assert(b.nav.pass(index(e.x, e.z), e.side));
          assert(!b.nav.pass(index(e.x, e.z), e.side === 1 ? 2 : 1));
        }
        if (mode === "rule") assert(mission(b).includes(normal.HOME.name));
      }
      const w = new Game({
        region,
        swapStarts: true,
        grazing: true,
        rivals: true,
        retinue: "fu",
        rivalBand: "xia",
        seed: 351,
        concord: true,
        opening: 1,
      });
      assert.equal(w.capital(1), normal.RIVAL);
      assert(w.units.some((a) => a.kind === "liubei" && a.side === 1));
      assert(w.units.some((a) => a.kind === "shen" && a.side === 2));
      assert.deepEqual(
        w.pasture!.flocks.map((a) => [a.x, a.z, a.head]),
        new Game({
          region,
          seed: 351,
          grazing: true,
          rivals: true,
          retinue: "fu",
          rivalBand: "xia",
          concord: true,
          opening: 1,
        }).pasture!.flocks.map((a) => [a.x, a.z, a.head]),
      );
      const c = new Chronicle(w);
      const hero = w.units.find((a) => a.kind === "liubei")!;
      c.apply({
        op: "order",
        ids: [hero.id],
        intent: "walk",
        p: { x: w.towns[0].x, z: w.towns[0].z },
        id: 0,
      });
      for (let i = 0; i < 64; i++) c.step();
      const restored = new Game({}, JSON.parse(JSON.stringify(w.snapshot())));
      assert.equal(restored.geo, flipped);
      assert.equal(restored.nav.land, restored.geo);
      restored.run(48);
      for (let i = 0; i < 48; i++) c.step();
      assert.equal(fingerprint(w), fingerprint(restored));
      const film = new Replay(
        validateTape(JSON.parse(JSON.stringify(c.seal()))),
      );
      film.to(17);
      film.to(112);
      assert(film.verified);
      assert.equal(film.world.geo, flipped);
    },
  );
test("campaign starts remain fixed, and an invalid exchange flag cannot enter a tape or a room", () => {
  assert.throws(() => new Game({ chapter: 0, swapStarts: true }));
  const w = new Game({ region: "fu", swapStarts: true });
  const film = new Chronicle(w).seal();
  Object.assign(film.initial.options, { swapStarts: 1 });
  assert.throws(() => validateTape(film));
  assert.equal(settings({ ...standard, swapStarts: "yes" }), undefined);
  assert.deepEqual(settings({ ...standard, swapStarts: false }), standard);
});
test("either duelist can play at the far capital and co-op retains the shared home", () => {
  for (const region of regions)
    for (const swapStarts of [false, true]) {
      const s = settings({
        ...standard,
        region,
        swapStarts,
        retinue: "chengdu",
        rivalBand: "han",
      })!;
      const o = opening(s),
        host = screenGame(o, 1),
        guest = screenGame(o, 2);
      assert.equal(host.geo, boardFor(region, swapStarts));
      assert.equal(guest.geo, boardFor(region, !swapStarts));
      assert.equal(guest.geo.HOME, host.geo.RIVAL);
      assert.equal(guest.nav.land, guest.geo);
      assert.equal(o.retinue, "chengdu");
      assert.equal(guest.options.retinue, "han");
      assert.equal(!!o.swapStarts, swapStarts);
      assert.equal(
        screenGame(opening({ ...s, table: "coop" }), 1).geo,
        host.geo,
      );
    }
});
