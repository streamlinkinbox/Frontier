import { erg } from "./erg.js";
self.onmessage = ({ data: { seed, canyon } }) => {
  try {
    const report = (percent, message) => self.postMessage({ percent, message });
    const field = erg(seed, canyon);
    const terrain = field.bake(1025, 2.5, 36, report);
    delete terrain.height;
    const transfer = [terrain.h.buffer];
    let rocks;
    if (canyon) {
      rocks = field.cliffs(report);
      transfer.push(
        rocks.positions.buffer,
        rocks.indices.buffer,
        rocks.grid.values.buffer,
      );
    }
    self.postMessage({ terrain, rocks }, transfer);
  } catch (e) {
    self.postMessage({ error: e.stack || e.message });
  }
};
