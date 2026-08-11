import * as THREE from 'three';
import { CONFIG } from '../config.js';
import {
  createCollisionWorld,
  addWalkable,
  addWalkableFromCenter,
  addSolidFromCenter,
  addSolidBox,
} from './collision.js';

const MAT = {
  land: 0x5a6b52,
  path: 0x8a7a62,
  stone: 0x8e8e88,
  wall: 0x6f6f6a,
  house: 0x7a6550,
  roof: 0x5c4638,
  sea: 0x2a6b9a,
  mountain: 0x4a5548,
  courtyard: 0x9a9588,
  tower: 0x757570,
};

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.9,
    metalness: opts.metalness ?? 0.05,
  });
}

function addBox(scene, collision, {
  x, y, z, w, h, d, color, walkable = false, solid = true, castShadow = true,
}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  scene.add(mesh);

  if (walkable) {
    addWalkableFromCenter(collision, x, z, w, d, y + h / 2);
  }
  if (solid) {
    addSolidFromCenter(collision, x, y, z, w, h, d);
  }

  return mesh;
}

function addCylinder(scene, collision, {
  x, y, z, radiusTop, radiusBottom, height, color,
  walkable = false, solid = true, radialSegments = 12,
}) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments),
    mat(color),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  // Silindiri AABB ile yaklaşıkla (greybox için yeterli)
  const r = Math.max(radiusTop, radiusBottom);
  if (walkable) {
    addWalkableFromCenter(collision, x, z, r * 2, r * 2, y + height / 2);
  }
  if (solid) {
    addSolidFromCenter(collision, x, y, z, r * 2, height, r * 2);
  }

  return mesh;
}

/** Merdiven: basamak basamak yükselen yürünebilir kutular (solid yok — step-up ile çıkılır) */
function addStairs(scene, collision, {
  startX, startZ, dirX, dirZ, steps, stepW, stepD, stepH, baseY = 0, color = MAT.stone,
}) {
  const len = Math.hypot(dirX, dirZ) || 1;
  const fx = dirX / len;
  const fz = dirZ / len;

  for (let i = 0; i < steps; i++) {
    const x = startX + fx * (i + 0.5) * stepD;
    const z = startZ + fz * (i + 0.5) * stepD;
    const top = baseY + (i + 1) * stepH;
    const h = Math.max(top, 0.15);
    const y = top - h / 2;

    addBox(scene, collision, {
      x,
      y,
      z,
      w: stepW,
      h,
      d: stepD,
      color,
      walkable: true,
      solid: false,
    });
  }
}

/** Virajlı yol segmenti — yükseltilmiş yürünebilir platform */
function addPathSegment(scene, collision, {
  x, z, w, d, topY, color = MAT.path,
}) {
  const thickness = Math.max(0.2, topY);
  addBox(scene, collision, {
    x,
    y: topY - thickness / 2,
    z,
    w,
    h: thickness,
    d,
    color,
    walkable: true,
    // Yol gövdesi solid olursa kenarlardan geçiş bozulabilir; ince platformlarda
    // sadece walkable yeter. Kenar bariyerleri ayrı eklenir.
    solid: false,
  });
}

function buildSea(scene, collision) {
  // Kuzey tarafı: Karadeniz
  const sea = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 70),
    mat(MAT.sea, { roughness: 0.35, metalness: 0.2 }),
  );
  sea.rotation.x = -Math.PI / 2;
  sea.position.set(0, -0.4, -55);
  sea.receiveShadow = true;
  scene.add(sea);

  const b = CONFIG.world.bounds;

  // Yüksek deniz duvarı — kıyı çizgisinden denize geçilemez
  addSolidBox(collision, {
    minX: -70,
    maxX: 70,
    minY: -2,
    maxY: 20,
    minZ: -90,
    maxZ: b.minZ,
  });

  // Görsel kıyı bandı + alçak bariyer
  addBox(scene, collision, {
    x: 0,
    y: 0.6,
    z: b.minZ - 0.5,
    w: 100,
    h: 1.2,
    d: 1.2,
    color: 0x6a7a68,
    walkable: false,
    solid: true,
  });
}

/** Oynanabilir alanın dört yanı — denize / harita dışına düşmeyi engeller */
function buildPlayableBounds(scene, collision) {
  const b = CONFIG.world.bounds;
  const h = 16;
  const t = 2;

  const walls = [
    // Kuzey (deniz)
    { x: (b.minX + b.maxX) / 2, z: b.minZ - t / 2, w: b.maxX - b.minX + t * 2, d: t },
    // Güney
    { x: (b.minX + b.maxX) / 2, z: b.maxZ + t / 2, w: b.maxX - b.minX + t * 2, d: t },
    // Batı
    { x: b.minX - t / 2, z: (b.minZ + b.maxZ) / 2, w: t, d: b.maxZ - b.minZ },
    // Doğu
    { x: b.maxX + t / 2, z: (b.minZ + b.maxZ) / 2, w: t, d: b.maxZ - b.minZ },
  ];

  for (const w of walls) {
    addSolidBox(collision, {
      minX: w.x - w.w / 2,
      maxX: w.x + w.w / 2,
      minY: -1,
      maxY: h,
      minZ: w.z - w.d / 2,
      maxZ: w.z + w.d / 2,
    });

    // İnce görsel sınır çizgisi (greybox)
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w.w, 0.15, w.d),
      mat(0x3a4a55, { roughness: 1 }),
    );
    mesh.position.set(w.x, 0.08, w.z);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

function buildMountains(scene, collision) {
  // Güney / doğu / batı dağ sınırları
  const ridges = [
    // Güney sırt
    { x: 0, z: 48, w: 110, h: 18, d: 10 },
    // Güney-batı
    { x: -48, z: 30, w: 14, h: 16, d: 40 },
    // Güney-doğu
    { x: 48, z: 30, w: 14, h: 16, d: 40 },
    // Batı
    { x: -52, z: 0, w: 10, h: 14, d: 50 },
    // Doğu
    { x: 52, z: 0, w: 10, h: 14, d: 50 },
  ];

  for (const r of ridges) {
    addBox(scene, collision, {
      x: r.x,
      y: r.h / 2,
      z: r.z,
      w: r.w,
      h: r.h,
      d: r.d,
      color: MAT.mountain,
      walkable: false,
      solid: true,
    });
  }

  // Köşe tepecikler (silindir)
  const peaks = [
    { x: -40, z: 40, r: 8, h: 12 },
    { x: 40, z: 42, r: 7, h: 11 },
    { x: -45, z: 10, r: 6, h: 10 },
    { x: 45, z: 8, r: 6, h: 9 },
  ];
  for (const p of peaks) {
    addCylinder(scene, collision, {
      x: p.x,
      y: p.h / 2,
      z: p.z,
      radiusTop: p.r * 0.4,
      radiusBottom: p.r,
      height: p.h,
      color: MAT.mountain,
      walkable: false,
      solid: true,
      radialSegments: 8,
    });
  }
}

function buildHillAndCastle(scene, collision) {
  // Ortada yükselen tepe — teraslı silindir katmanlar
  const terraces = [
    { y: 1.0, r: 18, h: 2.0, color: 0x5f7058 },
    { y: 3.2, r: 14, h: 2.4, color: 0x667860 },
    { y: 5.6, r: 10.5, h: 2.4, color: 0x6c7e66 },
    { y: 8.0, r: 8, h: 2.4, color: 0x72866c },
    { y: 10.2, r: 6.2, h: 2.0, color: 0x788e72 },
  ];

  for (const t of terraces) {
    addCylinder(scene, collision, {
      x: 0,
      y: t.y,
      z: 0,
      radiusTop: t.r,
      radiusBottom: t.r + 0.8,
      height: t.h,
      color: t.color,
      // Üst yüz walkable; solid kapalı — yoksa yol/merdiven tepe AABB'sine sıkışır
      walkable: true,
      solid: false,
      radialSegments: 16,
    });
  }

  // Tepe çekirdeği — sadece merkez; yol/merdivenle çakışmasın diye dar
  addCylinder(scene, collision, {
    x: 0,
    y: 4,
    z: 0,
    radiusTop: 2.2,
    radiusBottom: 3.2,
    height: 8,
    color: 0x5a6a55,
    walkable: false,
    solid: true,
    radialSegments: 12,
  });

  const courtyardY = 11.2;

  // Kale avlusu
  addBox(scene, collision, {
    x: 0,
    y: courtyardY + 0.15,
    z: 0,
    w: 11,
    h: 0.3,
    d: 11,
    color: MAT.courtyard,
    walkable: true,
    solid: false,
  });

  // Sur duvarları (güneyde kapı boşluğu)
  const wallH = 3.2;
  const wallT = 0.7;
  const wallY = courtyardY + wallH / 2;
  const outer = 5.8;

  // Kuzey duvar
  addBox(scene, collision, {
    x: 0, y: wallY, z: -outer, w: 12, h: wallH, d: wallT, color: MAT.wall, solid: true,
  });
  // Doğu duvar
  addBox(scene, collision, {
    x: outer, y: wallY, z: 0, w: wallT, h: wallH, d: 12, color: MAT.wall, solid: true,
  });
  // Batı duvar
  addBox(scene, collision, {
    x: -outer, y: wallY, z: 0, w: wallT, h: wallH, d: 12, color: MAT.wall, solid: true,
  });
  // Güney duvar — kapı için iki parça
  addBox(scene, collision, {
    x: -3.6, y: wallY, z: outer, w: 4.2, h: wallH, d: wallT, color: MAT.wall, solid: true,
  });
  addBox(scene, collision, {
    x: 3.6, y: wallY, z: outer, w: 4.2, h: wallH, d: wallT, color: MAT.wall, solid: true,
  });

  // Köşe kuleleri
  const towers = [
    [outer, -outer],
    [-outer, -outer],
    [outer, outer],
    [-outer, outer],
  ];
  for (const [tx, tz] of towers) {
    addCylinder(scene, collision, {
      x: tx,
      y: courtyardY + 2.4,
      z: tz,
      radiusTop: 1.1,
      radiusBottom: 1.3,
      height: 4.8,
      color: MAT.tower,
      walkable: true,
      solid: true,
      radialSegments: 10,
    });
  }

  // İç siper / küçük duvar parçaları (cover)
  addBox(scene, collision, {
    x: 2.5, y: courtyardY + 0.7, z: -2, w: 2.2, h: 1.2, d: 0.45, color: MAT.stone, solid: true,
  });
  addBox(scene, collision, {
    x: -2.2, y: courtyardY + 0.7, z: 1.5, w: 0.45, h: 1.2, d: 2.4, color: MAT.stone, solid: true,
  });
}

function buildWindingPathAndStairs(scene, collision) {
  // Kasabadan kaleye virajlı yol — her segment ~0.35m yükselir (stepHeight ile çıkılır)
  const pathPoints = [
    { x: 2, z: 28 },
    { x: 5, z: 24 },
    { x: 9, z: 20 },
    { x: 12, z: 16 },
    { x: 13, z: 12 },
    { x: 11, z: 8.5 },
    { x: 7, z: 6 },
    { x: 3, z: 4 },
    { x: -1, z: 2.5 },
    { x: -5, z: 1 },
    { x: -7, z: -2 },
    { x: -6, z: -5 },
    { x: -2.5, z: -6.5 },
    { x: 1.5, z: -7 },
    { x: 0, z: 7.8 }, // kapı yaklaşımı için güneye bağlantı ayrı merdivenle
  ];

  // Ana spiral (son nokta hariç — o sadece referans)
  const spiral = pathPoints.slice(0, -1);
  for (let i = 0; i < spiral.length; i++) {
    const p = spiral[i];
    const topY = 0.12 + i * 0.35;
    addPathSegment(scene, collision, {
      x: p.x,
      z: p.z,
      w: 3.6,
      d: 3.6,
      topY,
    });
  }

  // Yol kenarı düşük duvarlar (siper)
  const rails = [
    { x: 14.5, z: 14, w: 0.4, h: 0.9, d: 4, y: 2.2 },
    { x: 9, z: 7, w: 0.4, h: 0.9, d: 3.5, y: 3.4 },
    { x: -8.5, z: -2, w: 0.4, h: 0.9, d: 3.5, y: 4.6 },
    { x: -4, z: -7.5, w: 3, h: 0.9, d: 0.4, y: 5.3 },
  ];
  for (const r of rails) {
    addBox(scene, collision, {
      ...r,
      color: MAT.stone,
      solid: true,
      walkable: false,
    });
  }

  // Güney yamacı → ilk teras (yol yüksekliğinden tepeye)
  addStairs(scene, collision, {
    startX: 0,
    startZ: 20,
    dirX: 0,
    dirZ: -1,
    steps: 8,
    stepW: 3.4,
    stepD: 0.55,
    stepH: 0.28,
    baseY: 0,
    color: MAT.stone,
  });

  // Doğu yamacı ara merdiven
  addStairs(scene, collision, {
    startX: 16,
    startZ: 10,
    dirX: -1,
    dirZ: -0.25,
    steps: 14,
    stepW: 2.6,
    stepD: 0.5,
    stepH: 0.32,
    baseY: 1.5,
    color: 0x85857e,
  });

  // Kale kapısı merdiveni — güney sur boşluğuna (avluya)
  addStairs(scene, collision, {
    startX: 0,
    startZ: 9.5,
    dirX: 0,
    dirZ: -1,
    steps: 18,
    stepW: 3.0,
    stepD: 0.48,
    stepH: 0.3,
    baseY: 5.5,
    color: MAT.wall,
  });
}

function buildHistoricHouses(scene, collision) {
  // Kalenin etrafında siper alınabilecek tarihi ev kutuları
  const houses = [
    { x: -10, z: 22, w: 4, d: 3.5, h: 3.2 },
    { x: -15, z: 18, w: 3.5, d: 3, h: 2.8 },
    { x: 8, z: 26, w: 4.5, d: 3.2, h: 3.0 },
    { x: 14, z: 22, w: 3.2, d: 3.5, h: 2.6 },
    { x: -18, z: 12, w: 3, d: 4, h: 3.4 },
    { x: 18, z: 14, w: 3.5, d: 3, h: 2.9 },
    { x: -8, z: 30, w: 5, d: 3, h: 2.5 },
    { x: 4, z: 32, w: 3.5, d: 3.5, h: 3.1 },
    { x: -22, z: 20, w: 3, d: 3, h: 2.4 },
    { x: 20, z: 28, w: 4, d: 2.8, h: 2.7 },
    // Kale eteği yakın siperler
    { x: -12, z: 8, w: 2.5, d: 2.2, h: 2.0 },
    { x: 11, z: 5, w: 2.2, d: 2.5, h: 1.8 },
    { x: -16, z: 4, w: 3, d: 2, h: 2.2 },
  ];

  for (const h of houses) {
    // Gövde
    addBox(scene, collision, {
      x: h.x,
      y: h.h / 2,
      z: h.z,
      w: h.w,
      h: h.h,
      d: h.d,
      color: MAT.house,
      solid: true,
      walkable: false,
    });
    // Basit çatı (daha küçük kutu)
    addBox(scene, collision, {
      x: h.x,
      y: h.h + 0.35,
      z: h.z,
      w: h.w + 0.3,
      h: 0.7,
      d: h.d + 0.3,
      color: MAT.roof,
      solid: true,
      walkable: false,
    });
  }

  // Alçak taş duvar / bahçe duvarı — siper
  const covers = [
    { x: -6, z: 20, w: 6, h: 1.1, d: 0.4 },
    { x: 10, z: 20, w: 0.4, h: 1.2, d: 5 },
    { x: 0, z: 24, w: 5, h: 1.0, d: 0.4 },
    { x: -14, z: 14, w: 0.4, h: 1.15, d: 4 },
  ];
  for (const c of covers) {
    addBox(scene, collision, {
      x: c.x,
      y: c.h / 2,
      z: c.z,
      w: c.w,
      h: c.h,
      d: c.d,
      color: MAT.stone,
      solid: true,
    });
  }
}

function buildLand(scene, collision) {
  const size = CONFIG.world.groundSize;

  // Ana kara parçası (güney / merkez) — yürünebilir zemin
  const land = new THREE.Mesh(
    new THREE.BoxGeometry(size, 0.4, size * 0.75),
    mat(MAT.land),
  );
  land.position.set(0, -0.2, 12);
  land.receiveShadow = true;
  scene.add(land);

  addWalkable(collision, {
    minX: -size / 2,
    maxX: size / 2,
    minZ: -28,
    maxZ: size / 2 + 8,
    topY: 0,
  });

  // Hafif yardımcı ızgara (greybox okunabilirliği)
  const grid = new THREE.GridHelper(size, size / 4, 0x7a8f70, 0x3d4a38);
  grid.position.set(0, 0.02, 12);
  scene.add(grid);
}

function buildLighting(scene) {
  const ambient = new THREE.AmbientLight(0xb0c4de, 0.55);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight(0xfff2d6, 1.2);
  sun.position.set(30, 45, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 120;
  sun.shadow.camera.left = -60;
  sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 60;
  sun.shadow.camera.bottom = -60;
  scene.add(sun);

  // Karadeniz üzeri biraz daha soğuk gökyüzü
  scene.background = new THREE.Color(0x7ea8c8);
  scene.fog = new THREE.Fog(0x7ea8c8, 45, 140);
}

/**
 * Giresun Kalesi ve çevresi — low-poly greybox harita
 */
export function createWorld(scene) {
  const collision = createCollisionWorld();

  buildLighting(scene);
  buildLand(scene, collision);
  buildSea(scene, collision);
  buildPlayableBounds(scene, collision);
  buildMountains(scene, collision);
  buildHillAndCastle(scene, collision);
  buildWindingPathAndStairs(scene, collision);
  buildHistoricHouses(scene, collision);

  return {
    collision,
    spawn: {
      x: CONFIG.world.spawn.x,
      y: CONFIG.world.spawn.y,
      z: CONFIG.world.spawn.z,
    },
  };
}
