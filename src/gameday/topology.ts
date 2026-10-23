// Nine incident components; users is the healthy auxiliary traffic source.
export const COMPONENTS = [
  "web",
  "gateway",
  "checkout",
  "payments",
  "inventory",
  "cart",
  "postgres",
  "redis",
  "card-processor",
  "users",
] as const;
export const EDGES: [string, string][] = [
  ["web", "gateway"],
  ["gateway", "checkout"],
  ["gateway", "users"],
  ["checkout", "payments"],
  ["checkout", "inventory"],
  ["checkout", "cart"],
  ["inventory", "postgres"],
  ["cart", "redis"],
  ["payments", "card-processor"],
];
export const PEERS = new Set(["postgres", "redis", "card-processor"]);
