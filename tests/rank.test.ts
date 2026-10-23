import { expect, it } from "vitest";
import { rankSuspects } from "../src/engine/rank";
import { loudestComponent } from "../src/engine/baseline";
import { at, emptyTelemetry, slowFixture, span } from "./fixtures";
it("separates slow postgres from the loud frontend victim", () => {
  const t = slowFixture(),
    r = rankSuspects(t);
  expect(r.suspects[0].component).toBe("postgres");
  expect(r.suspects.find((s) => s.component === "web")?.role).toBe("symptom");
  expect(loudestComponent(t)[0]).toBe("web");
});
it("is not distracted by a healthy deploy five minutes before onset", () => {
  const t = slowFixture();
  t.changes.push({
    id: "herring",
    ts: at(25),
    component: "users",
    type: "deploy",
    detail: "release 8",
  });
  expect(rankSuspects(t).suspects[0].component).toBe("postgres");
});
it("returns sorted suspects with citations and bounded confidence", () => {
  const r = rankSuspects(slowFixture());
  expect(r.suspects.length).toBeGreaterThanOrEqual(3);
  expect(r.suspects[0].evidence.length).toBeGreaterThan(0);
  expect(r.suspects.map((s) => s.score)).toEqual(
    r.suspects.map((s) => s.score).sort((a, b) => b - a),
  );
  expect(r.confidence).toBeGreaterThanOrEqual(0);
  expect(r.confidence).toBeLessThanOrEqual(1);
});
it("handles no observations with zero confidence", () =>
  expect(rankSuspects(emptyTelemetry()).confidence).toBe(0));
it("breaks baseline ties alphabetically", () => {
  const t = emptyTelemetry();
  t.logs = ["web", "cart"].map((service) => ({
    ts: at(31),
    service,
    severity: "ERROR",
    body: "failed",
    attributes: {},
  }));
  expect(loudestComponent(t).slice(0, 2)).toEqual(["cart", "web"]);
});

it("a concurrent mild slowdown does not outrank the error origin", () => {
  const t = slowFixture();
  for (let minute = 0; minute < 45; minute++) {
    t.spans.push({
      ...span(
        `u-${minute}`,
        "users",
        null,
        minute >= 31 && minute <= 35 ? 250 : 100,
        at(minute),
        "ok",
      ),
      traceId: `aux-${minute}`,
    });
  }
  const ranking = rankSuspects(t);
  expect(
    ranking.suspects.find((s) => s.component === "users")!.signals
      .selfTimeRatio,
  ).toBeGreaterThan(0);
  expect(ranking.suspects[0].component).toBe("postgres");
});
