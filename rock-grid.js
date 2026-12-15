import { mix } from "./rock2/SpatialNoise3D.js";
// Keep only the final scalar grid for player queries, not erosion work buffers.
export function sampler({
  originX,
  originY,
  originZ,
  voxelSize,
  nx,
  ny,
  nz,
  strideY,
  strideZ,
  values,
}) {
  return (x, y, z) => {
    const u = (x - originX) / voxelSize,
      v = (y - originY) / voxelSize,
      w = (z - originZ) / voxelSize;
    if (u < 0 || u >= nx - 1 || v < 0 || v >= ny - 1 || w < 0 || w >= nz - 1)
      return 100;
    const i = Math.floor(u),
      j = Math.floor(v),
      k = Math.floor(w),
      id = i + j * strideY + k * strideZ;
    const line = (a) => mix(values[a], values[a + 1], u - i),
      plane = (a) => mix(line(a), line(a + strideY), v - j);
    return mix(plane(id), plane(id + strideZ), w - k);
  };
}
