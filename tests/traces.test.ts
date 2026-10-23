import { expect, it } from "vitest";
import {
  analyzeTraces,
  exclusiveTime,
  buildTraceTrees,
} from "../src/engine/traces";
import { span } from "./fixtures";
it("attributes deepest client error to the peer", () => {
  const spans = [
    span("w", "web"),
    span("i", "inventory", "w"),
    span("p", "inventory", "i", 80, undefined, "error", "postgres"),
  ];
  const analysis = analyzeTraces(spans);
  expect(analysis.postgres.origins).toBe(1);
  expect(analysis.web.origins).toBe(0);
  expect(analysis.web.propagated).toBe(1);
});
it("subtracts union of overlapping child intervals", () => {
  const p = span("p", "web", null, 100);
  expect(
    exclusiveTime(p, [
      span("a", "cart", "p", 70),
      span("b", "inventory", "p", 80),
    ]),
  ).toBe(20);
});
it("clips child intervals to their parent", () =>
  expect(
    exclusiveTime(span("p", "web", null, 50), [span("c", "cart", "p", 90)]),
  ).toBe(0));
it("counts fanout per parent request", () =>
  expect(
    analyzeTraces([
      span("p", "cart"),
      span("a", "cart", "p", 10, undefined, "ok", "redis"),
      span("b", "cart", "p", 10, undefined, "ok", "redis"),
    ]).cart.fanouts,
  ).toContain(2));
it("treats missing parents as forest entries", () =>
  expect(buildTraceTrees([span("a", "cart", "missing")]).length).toBe(1));
it("isolates identical span ids in different traces", () => {
  const a = span("p", "web");
  const b = { ...span("c", "cart", "p"), traceId: "another" };
  expect(buildTraceTrees([a, b])).toHaveLength(2);
});

it("selects one best exemplar, errors first then longest duration", () => {
  const samples = [
    span("slow-ok", "cart", null, 9000, undefined, "ok"),
    span("short-error", "cart", null, 20),
    span("long-error", "cart", null, 300),
  ];
  expect(analyzeTraces(samples).cart.exemplars.map((s) => s.spanId)).toEqual([
    "long-error",
  ]);
  expect(
    analyzeTraces([...samples].reverse()).cart.exemplars.map((s) => s.spanId),
  ).toEqual(["long-error"]);
});
