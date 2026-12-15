export function carve(r) {
  const open = new Set(),
    parent = new Map(),
    id = (x, y) => x + "," + y;
  function visit(x, y) {
    const a = id(x, y);
    open.add(a);
    const dirs = [
      [0, 2],
      [2, 0],
      [-2, 0],
      [0, -2],
    ];
    while (dirs.length) {
      const [i, j] = dirs.splice(Math.floor(r() * dirs.length), 1)[0],
        b = id(x + i, y + j);
      if (Math.abs(x + i) > 8 || y + j < 1 || y + j > 15 || open.has(b))
        continue;
      const mid = id(x + i / 2, y + j / 2);
      open.add(mid);
      parent.set(mid, a);
      parent.set(b, mid);
      visit(x + i, y + j);
    }
  }
  visit(0, 1);
  open.add("0,0");
  open.add("0,16");
  parent.set("0,1", "0,0");
  parent.set("0,16", "0,15");
  return { open, parent, id };
}
