// Module resolve hook: redirect bare "three" to the headless shim,
// except for the shim itself, which must get the real three build.
import { pathToFileURL } from "node:url";

const REAL = pathToFileURL(`${import.meta.dirname}/../node_modules/three/build/three.module.js`).href;

export async function resolve(specifier, context, next) {
  if (specifier === "three") {
    if (context.parentURL && context.parentURL.endsWith("/three-shim.mjs")) {
      return { url: REAL, shortCircuit: true, format: "module" };
    }
    return { url: new URL("./three-shim.mjs", import.meta.url).href, shortCircuit: true, format: "module" };
  }
  return next(specifier, context);
}
