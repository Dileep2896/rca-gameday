import { describe, expect, it } from "vitest";
import { toTemplate, mineTemplates } from "../src/engine/templates";
describe("log templates", () => {
  it("groups variable order ids and durations", () =>
    expect(toTemplate("order 8812 failed after 3021ms")).toBe(
      toTemplate("order 17 failed after 12ms"),
    ));
  it.each([
    ["request 42", "request <num>"],
    ["id 0xdeadbeef", "id <hex>"],
    ["id aabbccddeeff0011", "id <hex>"],
    ["id 550e8400-e29b-41d4-a716-446655440000", "id <uuid>"],
    ["host 192.168.10.2", "host <ip>"],
    ["wait 3.2s", "wait <duration>"],
    ['key "hello"', "key <str>"],
    ["key 'sku'", "key <str>"],
  ])("masks %s", (value, output) => expect(toTemplate(value)).toBe(output));
  it("mines stable ids and distinct services", () => {
    const logs = ["web", "cart"].map((service) => ({
      ts: "",
      service,
      severity: "WARN" as const,
      body: "order 12 failed",
      attributes: {},
    }));
    const a = mineTemplates(logs);
    expect(a[0].count).toBe(2);
    expect(a[0].services).toEqual(["cart", "web"]);
    expect(a[0].id).toBe(mineTemplates([...logs].reverse())[0].id);
  });
});
