export const percent = (n: number | null, digits = 1) =>
  n === null ? "—" : `${(n * 100).toFixed(digits)}%`;
export const number = (n: number) => Math.round(n).toLocaleString("en-US");
export const clockTime = (iso: string) => iso.slice(11, 19);
export const kindName = (s: string) => s.replaceAll("_", " ");
