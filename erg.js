import { erg as dunes } from "./dune-field.js";
import { canyon } from "./canyon.js";
export { readSurface, palettes } from "./dune-field.js";
export function erg(seed, withCanyon = true) {
  const field = dunes(seed, withCanyon);
  return withCanyon
    ? { ...field, ...canyon(seed, field.n, field.phase, field.angle) }
    : field;
}
