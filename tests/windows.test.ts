import { expect, it } from "vitest";
import {
  detectOnset,
  splitWindows,
  timeline,
  inWindow,
  alertHeadline,
} from "../src/engine/windows";
import { at, emptyTelemetry, slowFixture } from "./fixtures";
it("detects the first elevated minute", () =>
  expect(detectOnset(slowFixture())).toBe(at(30)));
it("falls back to incident boundary for an empty signal", () =>
  expect(detectOnset(emptyTelemetry())).toBe(at(30)));
it("uses half-open windows", () => {
  const t = slowFixture();
  const w = splitWindows(t);
  expect(w.baseline.spans).toHaveLength(120);
  expect(w.incident.spans).toHaveLength(60);
});
it("returns 45 minute points with request error rates", () => {
  const points = timeline(slowFixture());
  expect(points).toHaveLength(45);
  expect(points[31].errorRate).toBe(1);
});

it("compares absolute timestamps with different timezone offsets", () => {
  expect(inWindow("2026-01-15T02:31:00-08:00", at(30), at(45))).toBe(true);
  expect(inWindow("2026-01-15T12:45:00+02:00", at(30), at(45))).toBe(false);
});
it("derives an alert route and symptom from edge telemetry", () => {
  const t = slowFixture();
  expect(alertHeadline(t)).toContain("High 5xx on /checkout");
  for (const s of t.spans) s.attributes["http.route"] = "/cart";
  expect(alertHeadline(t)).toContain("/cart");
});
