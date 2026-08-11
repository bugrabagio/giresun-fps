import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * CS tarzı tüfek (AK/M4 greybox):
 * - Kameranın sağ altında viewmodel
 * - Recoil + muzzle flash
 * - Raycast isabet izleri
 */
export class Weapon {
  constructor(camera, input, scene, enemyManager = null) {
    this.camera = camera;
    this.input = input;
    this.scene = scene;
    this.enemyManager = enemyManager;

    this.ammo = CONFIG.weapon.magazine;
    this.reserve = CONFIG.weapon.reserve;
    this.cooldown = 0;
    this.recoil = 0;
    this.flashTimer = 0;

    this.ammoEl = document.getElementById('ammo');
    this.crosshairEl = document.getElementById('crosshair');

    this.raycaster = new THREE.Raycaster();
    this._dir = new THREE.Vector3();
    this._muzzleWorld = new THREE.Vector3();
    this.impacts = [];
    this.maxImpacts = CONFIG.weapon.maxImpacts ?? 64;

    this.impactGeo = new THREE.SphereGeometry(0.045, 8, 8);
    this.impactMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
    this.impactRingMat = new THREE.MeshBasicMaterial({
      color: 0x333333,
      side: THREE.DoubleSide,
    });

    // Sağ alt köşe — FPS viewmodel
    this.group = new THREE.Group();
    this.restPosition = new THREE.Vector3(0.32, -0.32, -0.62);
    this.restRotation = new THREE.Euler(0.04, 0.08, 0.02);
    this.group.position.copy(this.restPosition);
    this.group.rotation.copy(this.restRotation);
    camera.add(this.group);

    this._buildRifle();
    this._updateAmmoHud();
  }

  _box(w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    this.group.add(mesh);
    return mesh;
  }

  _buildRifle() {
    const wood = new THREE.MeshStandardMaterial({
      color: 0x5c3a22,
      roughness: 0.85,
      metalness: 0.05,
    });
    const metal = new THREE.MeshStandardMaterial({
      color: 0x3a3e42,
      roughness: 0.4,
      metalness: 0.75,
    });
    const dark = new THREE.MeshStandardMaterial({
      color: 0x22262a,
      roughness: 0.5,
      metalness: 0.55,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: 0x6b7278,
      roughness: 0.35,
      metalness: 0.8,
    });

    // Üst gövde (receiver)
    this._box(0.07, 0.1, 0.38, metal, 0, 0.04, 0.02);
    // Alt gövde
    this._box(0.065, 0.06, 0.28, dark, 0, -0.02, 0.04);
    // El kundağı (handguard)
    this._box(0.075, 0.08, 0.2, wood, 0, 0.02, -0.22);
    // Namlu
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.016, 0.36, 8),
      accent,
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.035, -0.48);
    this.group.add(barrel);

    // Gaz borusu (AK hissi)
    const gas = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6),
      metal,
    );
    gas.rotation.x = Math.PI / 2;
    gas.position.set(0, 0.07, -0.36);
    this.group.add(gas);

    // Nişangah (ön / arka)
    this._box(0.02, 0.045, 0.02, dark, 0, 0.1, -0.55);
    this._box(0.035, 0.04, 0.025, dark, 0, 0.1, 0.12);

    // Magazin (eğik — AK)
    this._box(0.05, 0.16, 0.08, dark, 0, -0.12, -0.04, 0.35, 0, 0);

    // Kabza
    this._box(0.045, 0.14, 0.07, wood, 0, -0.12, 0.12, 0.35, 0, 0);

    // Dipçik
    this._box(0.055, 0.09, 0.22, wood, 0, 0.01, 0.34);
    this._box(0.06, 0.12, 0.04, wood, 0, -0.02, 0.46);

    // Tetik koruması
    this._box(0.03, 0.04, 0.06, accent, 0, -0.06, 0.1);

    // Namlu ucu — flash referansı
    this.muzzleLocal = new THREE.Vector3(0, 0.035, -0.68);

    // Muzzle flash (yıldız benzeri düzlemler)
    this.flashGroup = new THREE.Group();
    this.flashGroup.position.copy(this.muzzleLocal);
    this.group.add(this.flashGroup);

    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xffe08a,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const flashCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff5d0 }),
    );
    this.flashGroup.add(flashCore);

    for (let i = 0; i < 4; i++) {
      const spike = new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.16), flashMat);
      spike.rotation.z = (i * Math.PI) / 4;
      this.flashGroup.add(spike);
    }

    this.flashGroup.visible = false;

    this.muzzleLight = new THREE.PointLight(0xffaa44, 0, 5);
    this.muzzleLight.position.copy(this.muzzleLocal);
    this.group.add(this.muzzleLight);
  }

  update(dt, locked) {
    if (this.cooldown > 0) this.cooldown -= dt;

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.flashGroup.visible = false;
        this.muzzleLight.intensity = 0;
        this.crosshairEl?.classList.remove('firing');
      }
    }

    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 14, dt);

    if (locked && this.input.mousePressed('left')) {
      this.tryFire();
    }

    const t = performance.now() * 0.001;
    const bobX = Math.sin(t * 1.5) * 0.003;
    const bobY = Math.cos(t * 2.2) * 0.0025;

    this.group.position.set(
      this.restPosition.x + bobX,
      this.restPosition.y + bobY + this.recoil * 0.2,
      this.restPosition.z + this.recoil,
    );
    this.group.rotation.set(
      this.restRotation.x - this.recoil * 2.2,
      this.restRotation.y + this.recoil * 0.25,
      this.restRotation.z,
    );
  }

  tryFire() {
    const { fireRate, gunRecoil, recoilKick } = CONFIG.weapon;
    if (this.cooldown > 0) return false;

    if (this.ammo <= 0) {
      this.cooldown = 0.2;
      return false;
    }

    this.ammo -= 1;
    this.cooldown = fireRate;
    this.recoil = Math.min(this.recoil + gunRecoil, gunRecoil * 2.5);
    this.flashTimer = 0.055;

    this.flashGroup.visible = true;
    this.flashGroup.rotation.z = Math.random() * Math.PI;
    this.flashGroup.scale.setScalar(0.85 + Math.random() * 0.5);
    this.muzzleLight.intensity = 3.2;

    this.crosshairEl?.classList.add('firing');
    this._updateAmmoHud();

    // Kamera geri tepmesi
    this.camera.rotation.x += recoilKick * (0.75 + Math.random() * 0.5);
    this.camera.rotation.y += (Math.random() - 0.5) * recoilKick * 0.45;

    this._castBullet();
    return true;
  }

  _castBullet() {
    this.camera.getWorldDirection(this._dir);
    this.raycaster.set(this.camera.position, this._dir);
    this.raycaster.far = CONFIG.weapon.range ?? 200;

    const hits = this.raycaster.intersectObjects(this.scene.children, true);
    for (const hit of hits) {
      if (this._isIgnored(hit.object)) continue;

      // Düşman isabeti
      const enemy = this.enemyManager?.resolveEnemy(hit.object);
      if (enemy?.alive) {
        enemy.takeDamage(CONFIG.weapon.damage);
        this._spawnImpact(hit.point, hit.face?.normal, hit.object);
        break;
      }

      this._spawnImpact(hit.point, hit.face?.normal, hit.object);
      break;
    }
  }

  _isIgnored(obj) {
    let o = obj;
    while (o) {
      if (o === this.group || o === this.camera) return true;
      if (o.userData?.isImpact) return true;
      if (o.isLight) return true;
      o = o.parent;
    }
    return false;
  }

  _spawnImpact(point, normal, target) {
    const mark = new THREE.Group();
    mark.userData.isImpact = true;

    const core = new THREE.Mesh(this.impactGeo, this.impactMat);
    mark.add(core);

    const ring = new THREE.Mesh(new THREE.CircleGeometry(0.07, 10), this.impactRingMat);
    mark.add(ring);

    // Yüzeye oturt
    const n = normal ? normal.clone() : new THREE.Vector3(0, 1, 0);
    if (target) {
      const normalMatrix = new THREE.Matrix3().getNormalMatrix(target.matrixWorld);
      n.applyMatrix3(normalMatrix).normalize();
    }
    mark.position.copy(point).addScaledVector(n, 0.02);
    mark.lookAt(point.clone().add(n));

    this.scene.add(mark);
    this.impacts.push(mark);

    while (this.impacts.length > this.maxImpacts) {
      const old = this.impacts.shift();
      this.scene.remove(old);
      old.traverse((c) => {
        if (c.geometry && c.geometry !== this.impactGeo) c.geometry.dispose();
      });
    }
  }

  reload() {
    const { magazine } = CONFIG.weapon;
    if (this.ammo >= magazine || this.reserve <= 0) return;
    const need = magazine - this.ammo;
    const take = Math.min(need, this.reserve);
    this.ammo += take;
    this.reserve -= take;
    this._updateAmmoHud();
  }

  _updateAmmoHud() {
    if (this.ammoEl) {
      this.ammoEl.textContent = `${this.ammo} / ${this.reserve}`;
    }
  }
}
