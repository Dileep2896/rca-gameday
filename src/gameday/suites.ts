import { KINDS } from "../engine/types";
export const DEV_SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);
export const GAMEDAY_SEEDS = Array.from({ length: 36 }, (_, i) => i + 1001);
export const SHIFT_SEEDS = Array.from({ length: 18 }, (_, i) => i + 2001);
export const kindForSeed = (seed: number) =>
  KINDS[
    (((seed >= 2001 ? seed - 2001 : seed >= 1001 ? seed - 1001 : seed - 1) %
      6) +
      6) %
      6
  ];
