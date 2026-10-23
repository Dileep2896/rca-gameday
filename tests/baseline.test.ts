import { expect, it } from "vitest";
import { baselineRankings } from "../src/engine/baseline";
import { emptyTelemetry, slowFixture, at } from "./fixtures";
it("compares distinct observed signals with a fixed supplied prior", () => {
  const t = slowFixture();
  t.changes.push({
    id: "deploy",
    component: "users",
    type: "deploy",
    ts: at(28),
    detail: "release",
  });
  t.changes.push({
    id: "future",
    component: "cart",
    type: "config",
    ts: at(40),
    detail: "settings",
  });
  const b = baselineRankings(t, ["cart", "users", "web"]);
  expect(b.loudest[0]).toBe("web");
  expect(b.deepestError[0]).toBe("postgres");
  expect(b.slowestSelfTime[0]).toBe("postgres");
  expect(b.recentChange[0]).toBe("users");
  expect(b.prior).toEqual(["cart", "users", "web"]);
  expect(baselineRankings(emptyTelemetry(), b.prior).prior).toEqual(b.prior);
});
it("falls back to loudest with no preceding change", () => {
  const t = slowFixture();
  expect(baselineRankings(t, []).recentChange).toEqual(
    baselineRankings(t, []).loudest,
  );
});
