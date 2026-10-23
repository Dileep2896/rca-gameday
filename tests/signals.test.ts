import { expect, it } from "vitest";
import { extractSignals } from "../src/engine/signals";
import { slowFixture, at } from "./fixtures";
it("normalizes all signals to [0,1]", () => {
  for (const row of Object.values(extractSignals(slowFixture())))
    for (const v of Object.values(row.signals)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
});
it("does not give an unrelated healthy deploy a change signal", () => {
  const t = slowFixture();
  t.changes.push({
    id: "c",
    ts: at(25),
    component: "users",
    type: "deploy",
    detail: "release 7",
  });
  expect(extractSignals(t).users.signals.changeNearOnset).toBe(0);
});

it("a root deploy thirty minutes earlier is outside changeNearOnset", () => {
  const t = slowFixture();
  t.changes.push({
    id: "old",
    ts: at(0),
    component: "postgres",
    type: "deploy",
    detail: "release 5",
  });
  expect(extractSignals(t).postgres.signals.changeNearOnset).toBe(0);
  t.changes[0].ts = at(25);
  expect(extractSignals(t).postgres.signals.changeNearOnset).toBe(1);
});
