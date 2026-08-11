import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Basit kırmızı insansı bot (silindir gövde + kafa).
 * Aggro mesafesinde oyuncuya döner ve ateş eder.
 */
export class Enemy {
  constructor(scene, { x, y, z, id }) {
    this.scene = scene;
    this.id = id;
    this.alive = true;
    this.health = CONFIG.enemy.health;
    this.maxHealth = CONFIG.enemy.health;
    this.fireCooldown = 0;
    this.hitFlash = 0;

    this.position = new THREE.Vector3(x, y, z);
    this._toPlayer = new THREE.Vector3();
    this._eye = new THREE.Vector3();
    this._dir = new THREE.Vector3();

    this.group = new THREE.Group();
    this.group.position.copy(this.position);
    this.group.userData.isEnemy = true;
    this.group.userData.enemy = this;

    this._buildMesh();
    scene.add(this.group);

    this.raycaster = new THREE.Raycaster();
  }

  _buildMesh() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xc62828,
      roughness: 0.7,
      metalness: 0.1,
      emissive: 0x000000,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xef5350,
      roughness: 0.65,
      metalness: 0.05,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x4a1515,
      roughness: 0.8,
      metalness: 0.15,
    });

    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.32, 1.2, 10),
      bodyMat,
    );
    body.position.y = 0.9;
    body.castShadow = true;
    this._tag(body);
    this.group.add(body);
    this.bodyMat = bodyMat;

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), headMat);
    head.position.y = 1.72;
    head.castShadow = true;
    this._tag(head);
    this.group.add(head);
    this.headMat = headMat;

    const shoulders = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.2, 0.28),
      bodyMat,
    );
    shoulders.position.y = 1.35;
    this._tag(shoulders);
    this.group.add(shoulders);

    // Silah — yerel -Z (bakış yönü)
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.45), darkMat);
    gun.position.set(0.28, 1.15, -0.35);
    this._tag(gun);
    this.group.add(gun);

    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffcc66 }),
    );
    this.muzzleFlash.position.set(0.28, 1.15, -0.6);
    this.muzzleFlash.visible = false;
    this.group.add(this.muzzleFlash);

    const barBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.7, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x222222, depthWrite: false }),
    );
    barBg.position.y = 2.1;
    this.group.add(barBg);
    this.barBg = barBg;

    this.hpBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.66, 0.05),
      new THREE.MeshBasicMaterial({ color: 0x66ff66, depthWrite: false }),
    );
    this.hpBar.position.set(0, 2.1, 0.01);
    this.group.add(this.hpBar);
  }

  _tag(mesh) {
    mesh.userData.isEnemy = true;
    mesh.userData.enemy = this;
  }

  update(dt, player, scene) {
    if (!this.alive) return;

    if (this.fireCooldown > 0) this.fireCooldown -= dt;

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      if (this.hitFlash <= 0) {
        this.bodyMat.emissive.setHex(0x000000);
        this.headMat.color.setHex(0xef5350);
      }
    }

    this.muzzleFlash.visible = false;

    const playerPos = player.position;
    this._toPlayer.set(
      playerPos.x - this.group.position.x,
      0,
      playerPos.z - this.group.position.z,
    );
    const dist = this._toPlayer.length();
    const { aggroRange, fireRange, turnSpeed, fireRate, damage } = CONFIG.enemy;

    if (dist > aggroRange || dist < 0.05) return;

    // -Z bakış yönü oyuncuya
    const targetYaw = Math.atan2(this._toPlayer.x, -this._toPlayer.z);
    let dy = targetYaw - this.group.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.group.rotation.y += THREE.MathUtils.clamp(dy, -turnSpeed * dt, turnSpeed * dt);

    // HP bar billboard (kameraya doğru)
    const cam = player.camera;
    if (cam) {
      this.hpBar.quaternion.copy(cam.quaternion);
      this.barBg.quaternion.copy(cam.quaternion);
    }

    if (dist > fireRange) return;
    if (Math.abs(dy) > 0.5) return;
    if (this.fireCooldown > 0) return;
    if (!this._hasLineOfSight(playerPos, scene)) return;

    this.fireCooldown = fireRate;
    this.muzzleFlash.visible = true;
    player.takeDamage(damage);
  }

  _hasLineOfSight(playerPos, scene) {
    this._eye.set(
      this.group.position.x,
      this.group.position.y + 1.55,
      this.group.position.z,
    );
    this._dir.subVectors(playerPos, this._eye).normalize();
    const distToPlayer = this._eye.distanceTo(playerPos);

    this.raycaster.set(this._eye, this._dir);
    this.raycaster.far = distToPlayer + 0.5;

    const hits = this.raycaster.intersectObjects(scene.children, true);
    for (const hit of hits) {
      if (this._isSelf(hit.object)) continue;
      if (hit.object.userData?.isImpact) continue;
      if (hit.object.userData?.isEnemy) continue;
      if (hit.object.isLight) continue;
      // Oyuncudan önce bir engel var
      if (hit.distance < distToPlayer - 0.5) return false;
      break;
    }
    return true;
  }

  _isSelf(obj) {
    let o = obj;
    while (o) {
      if (o === this.group) return true;
      o = o.parent;
    }
    return false;
  }

  takeDamage(amount) {
    if (!this.alive) return false;

    this.health = Math.max(0, this.health - amount);
    this.hitFlash = 0.12;
    this.bodyMat.emissive.setHex(0x882222);
    this.headMat.color.setHex(0xffffff);

    const ratio = this.health / this.maxHealth;
    this.hpBar.scale.x = Math.max(0.001, ratio);
    this.hpBar.position.x = -0.33 * (1 - ratio);
    this.hpBar.material.color.setHex(
      ratio > 0.5 ? 0x66ff66 : ratio > 0.25 ? 0xffcc33 : 0xff4422,
    );

    if (this.health <= 0) {
      this.die();
      return true;
    }
    return false;
  }

  die() {
    if (!this.alive) return;
    this.alive = false;
    this.scene.remove(this.group);
    this.group.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) {
        if (Array.isArray(c.material)) c.material.forEach((m) => m.dispose());
        else c.material.dispose();
      }
    });
  }
}

export class EnemyManager {
  constructor(scene, spawns) {
    this.scene = scene;
    this.enemies = spawns.map(
      (s, i) => new Enemy(scene, { x: s.x, y: s.y, z: s.z, id: i }),
    );
  }

  update(dt, player) {
    for (const e of this.enemies) {
      if (e.alive) e.update(dt, player, this.scene);
    }
  }

  resolveEnemy(object) {
    let o = object;
    while (o) {
      if (o.userData?.enemy instanceof Enemy) return o.userData.enemy;
      o = o.parent;
    }
    return null;
  }

  get aliveCount() {
    return this.enemies.filter((e) => e.alive).length;
  }
}

/** Giresun Kalesi avlusu / kapı civarı */
export const CASTLE_ENEMY_SPAWNS = [
  { x: 2.0, y: 11.35, z: -3.2 },
  { x: -2.8, y: 11.35, z: 1.5 },
  { x: 3.2, y: 11.35, z: 2.5 },
];
