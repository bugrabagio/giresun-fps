/**
 * Greybox çarpışma yardımcıları.
 * - walkables: üstü yürünebilir platformlar (zemin, yol, merdiven, avlu)
 * - solids: içinden geçilemeyen AABB engeller (sur, ev, dağ)
 */

export function createCollisionWorld() {
  return {
    walkables: [],
    solids: [],
  };
}

/** Yürünebilir dikdörtgen platform (üst yüz = topY) */
export function addWalkable(world, { minX, maxX, minZ, maxZ, topY }) {
  world.walkables.push({ minX, maxX, minZ, maxZ, topY });
}

/** Katı kutu engel (tam 3D AABB) */
export function addSolidBox(world, { minX, maxX, minY, maxY, minZ, maxZ }) {
  world.solids.push({ minX, maxX, minY, maxY, minZ, maxZ });
}

/** Mesh merkez + boyutlardan solid ekle */
export function addSolidFromCenter(world, x, y, z, w, h, d) {
  addSolidBox(world, {
    minX: x - w / 2,
    maxX: x + w / 2,
    minY: y - h / 2,
    maxY: y + h / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  });
}

/** Mesh merkez + boyutlardan walkable üst yüzey ekle */
export function addWalkableFromCenter(world, x, z, w, d, topY) {
  addWalkable(world, {
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
    topY,
  });
}

/**
 * (x,z) altındaki en yüksek yürünebilir yüzey.
 * stepUp: CS tarzı basamak / küçük çıkıntı tırmanma payı
 */
export function getGroundHeight(world, x, z, feetY, stepUp, maxDrop = 10) {
  let best = -Infinity;

  for (const w of world.walkables) {
    if (x < w.minX || x > w.maxX || z < w.minZ || z > w.maxZ) continue;
    const top = w.topY;
    if (top <= feetY + stepUp && top >= feetY - maxDrop) {
      if (top > best) best = top;
    }
  }

  return best === -Infinity ? null : best;
}

/**
 * Yatay daire (radius) + dikey kapsül ile solid kesişiyor mu?
 * Üst yüzeye basınca (feet ≈ maxY) engel sayılmaz — walkable platformlar için.
 */
export function collidesSolid(world, x, z, feetY, headY, radius) {
  const topSkin = 0.06;

  for (const s of world.solids) {
    // Kutunun tamamen üstündeyse veya altında kalıyorsa yok say
    if (headY < s.minY || feetY >= s.maxY - topSkin) continue;

    const nearestX = Math.max(s.minX, Math.min(x, s.maxX));
    const nearestZ = Math.max(s.minZ, Math.min(z, s.maxZ));
    const dx = x - nearestX;
    const dz = z - nearestZ;
    if (dx * dx + dz * dz < radius * radius) {
      return true;
    }
  }
  return false;
}
