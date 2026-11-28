import * as THREE from 'three';

export interface StringBattleOptions {
  threadsPerBall: number;
  springStrength: number;
  ballSpeed: number;
}

type Fighter = {
  mesh: THREE.Mesh;
  position: THREE.Vector2;
  velocity: THREE.Vector2;
  color: THREE.Color;
  captureCooldown: number;
  alive: boolean;
};

type Thread = { owner: number; anchor: THREE.Vector2; line: THREE.Line; anchorMesh: THREE.Mesh };

const COLORS = [0x9b7bff, 0x42d9ce, 0xff668c];
const ARENA_RADIUS = 4.35;
const BALL_RADIUS = 0.24;

export class StringBattleScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  private fighters: Fighter[] = [];
  private threads: Thread[] = [];
  private arena?: THREE.Mesh;
  private floor?: THREE.Mesh;
  private options: StringBattleOptions;
  private elapsed = 0;
  private winner: number | null = null;
  private readonly threadGeometry = new THREE.SphereGeometry(0.035, 10, 8);

  constructor(options: Partial<StringBattleOptions> = {}) {
    this.options = { threadsPerBall: 4, springStrength: 2.2, ballSpeed: 1, ...options };
    this.scene.background = new THREE.Color(0x090a12);
    this.camera.position.set(0, 0, 15.8);
    this.camera.lookAt(0, 0, 0);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const key = new THREE.PointLight(0xb9a5ff, 95, 18);
    key.position.set(-3, 4, 6);
    this.scene.add(key);
    const fill = new THREE.PointLight(0x54d8cf, 55, 16);
    fill.position.set(4, -2, 4);
    this.scene.add(fill);
    this.buildArena();
    this.reset();
  }

  private buildArena() {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(ARENA_RADIUS, 0.075, 14, 180),
      new THREE.MeshStandardMaterial({ color: 0x77708e, metalness: 0.65, roughness: 0.28, emissive: 0x27203e })
    );
    this.arena = ring;
    this.scene.add(ring);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(ARENA_RADIUS, 96),
      new THREE.MeshBasicMaterial({ color: 0x10111d, transparent: true, opacity: 0.82 })
    );
    floor.position.z = -0.35;
    this.floor = floor;
    this.scene.add(floor);
    const inner = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS - 0.12, ARENA_RADIUS - 0.105, 180),
      new THREE.MeshBasicMaterial({ color: 0x655a86, transparent: true, opacity: 0.5, side: THREE.DoubleSide })
    );
    inner.position.z = -0.2;
    this.scene.add(inner);
  }

  reset() {
    for (const fighter of this.fighters) this.scene.remove(fighter.mesh);
    for (const thread of this.threads) {
      this.scene.remove(thread.line, thread.anchorMesh);
      thread.line.geometry.dispose();
      (thread.line.material as THREE.Material).dispose();
      (thread.anchorMesh.material as THREE.Material).dispose();
    }
    this.fighters = [];
    this.threads = [];
    this.elapsed = 0;
    this.winner = null;

    const starts = [
      new THREE.Vector2(-1.45, -0.85),
      new THREE.Vector2(1.45, -0.85),
      new THREE.Vector2(0, 1.55)
    ];
    starts.forEach((position, index) => {
      const color = new THREE.Color(COLORS[index]);
      const material = new THREE.MeshStandardMaterial({
        color, roughness: 0.22, metalness: 0.18,
        emissive: color.clone().multiplyScalar(0.28)
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 32, 24), material);
      mesh.position.set(position.x, position.y, 0.16);
      this.scene.add(mesh);
      const angle = index * Math.PI * 2 / 3 + 0.4;
      const velocity = new THREE.Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(1.25 * this.options.ballSpeed);
      this.fighters.push({ mesh, position: position.clone(), velocity, color, captureCooldown: 0, alive: true });
    });

    for (let owner = 0; owner < 3; owner++) {
      for (let i = 0; i < this.options.threadsPerBall; i++) {
        const angle = (owner * 2 * Math.PI / 3) + (i - (this.options.threadsPerBall - 1) / 2) * 0.24;
        const anchor = new THREE.Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(ARENA_RADIUS - 0.13);
        const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0.1), new THREE.Vector3(anchor.x, anchor.y, 0.1)]);
        const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: COLORS[owner], transparent: true, opacity: 0.72 }));
        line.frustumCulled = false;
        const anchorMesh = new THREE.Mesh(this.threadGeometry, new THREE.MeshBasicMaterial({ color: COLORS[owner] }));
        anchorMesh.position.set(anchor.x, anchor.y, 0.12);
        this.scene.add(line, anchorMesh);
        this.threads.push({ owner, anchor, line, anchorMesh });
      }
    }
    this.refreshThreadColors();
  }

  private refreshThreadColors() {
    for (const thread of this.threads) {
      const color = COLORS[thread.owner];
      (thread.line.material as THREE.LineBasicMaterial).color.setHex(color);
      (thread.anchorMesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    }
  }

  update(delta: number) {
    if (this.winner !== null) return;
    const dt = Math.min(delta, 0.04);
    const steps = 3;
    const h = dt / steps;
    this.elapsed += dt;
    for (let step = 0; step < steps; step++) this.step(h);
    this.updateVisuals();
  }

  private step(dt: number) {
    const forces = this.fighters.map(() => new THREE.Vector2());
    for (const thread of this.threads) {
      const fighter = this.fighters[thread.owner];
      if (!fighter?.alive) continue;
      const delta = thread.anchor.clone().sub(fighter.position);
      const distance = Math.max(delta.length(), 0.001);
      const restLength = 2.9;
      const stretch = Math.max(0, distance - restLength);
      const direction = delta.multiplyScalar(1 / distance);
      forces[thread.owner].addScaledVector(direction, stretch * this.options.springStrength * 1.8);
    }

    for (let i = 0; i < this.fighters.length; i++) {
      const fighter = this.fighters[i];
      if (!fighter.alive) continue;
      fighter.captureCooldown = Math.max(0, fighter.captureCooldown - dt);
      fighter.velocity.addScaledVector(forces[i], dt);
      fighter.velocity.multiplyScalar(Math.pow(0.997, dt * 60));
      fighter.position.addScaledVector(fighter.velocity, dt);
      const speedLimit = 4.8 * this.options.ballSpeed;
      if (fighter.velocity.length() > speedLimit) fighter.velocity.setLength(speedLimit);
      const distance = fighter.position.length();
      const maxDistance = ARENA_RADIUS - BALL_RADIUS - 0.1;
      if (distance > maxDistance) {
        const normal = fighter.position.clone().normalize();
        fighter.position.copy(normal.multiplyScalar(maxDistance));
        const outward = fighter.velocity.dot(normal);
        if (outward > 0) fighter.velocity.addScaledVector(normal, -1.82 * outward);
      }
    }

    for (let i = 0; i < this.fighters.length; i++) {
      for (let j = i + 1; j < this.fighters.length; j++) {
        const a = this.fighters[i], b = this.fighters[j];
        if (!a.alive || !b.alive) continue;
        const delta = b.position.clone().sub(a.position);
        const distance = delta.length();
        const minDistance = BALL_RADIUS * 2;
        if (distance >= minDistance || distance < 0.0001) continue;
        const normal = delta.multiplyScalar(1 / distance);
        const overlap = minDistance - distance;
        a.position.addScaledVector(normal, -overlap * 0.5);
        b.position.addScaledVector(normal, overlap * 0.5);
        const relative = b.velocity.clone().sub(a.velocity).dot(normal);
        if (relative < 0) {
          const impulse = -(1 + 0.88) * relative * 0.5;
          a.velocity.addScaledVector(normal, -impulse);
          b.velocity.addScaledVector(normal, impulse);
        }
        if (a.captureCooldown <= 0 && b.captureCooldown <= 0) {
          this.captureThread(i, j);
          a.captureCooldown = 0.72;
          b.captureCooldown = 0.72;
        }
      }
    }

    const counts = this.fighters.map((_, index) => this.threads.filter(thread => thread.owner === index).length);
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] === 0 && this.fighters[i].alive) {
        this.fighters[i].alive = false;
        this.fighters[i].mesh.visible = false;
        this.fighters[i].velocity.set(0, 0);
        for (const thread of this.threads) if (thread.owner === i) {
          thread.line.visible = false;
          thread.anchorMesh.visible = false;
        }
      }
    }
    const survivors = this.fighters.map((fighter, index) => fighter.alive ? index : -1).filter(index => index >= 0);
    if (survivors.length === 1) this.winner = survivors[0];
  }

  private captureThread(a: number, b: number) {
    const aCount = this.threads.filter(thread => thread.owner === a).length;
    const bCount = this.threads.filter(thread => thread.owner === b).length;
    if (aCount === 0 || bCount === 0) return;
    const loser = aCount <= bCount ? a : b;
    const winner = loser === a ? b : a;
    const candidate = this.threads.find(thread => thread.owner === loser);
    if (!candidate) return;
    candidate.owner = winner;
    this.refreshThreadColors();
  }

  private updateVisuals() {
    for (const fighter of this.fighters) {
      fighter.mesh.position.set(fighter.position.x, fighter.position.y, 0.16);
    }
    for (const thread of this.threads) {
      if (!thread.line.visible) continue;
      const fighter = this.fighters[thread.owner];
      const positions = (thread.line.geometry as THREE.BufferGeometry).attributes.position as THREE.BufferAttribute;
      positions.setXYZ(0, fighter.position.x, fighter.position.y, 0.08);
      positions.setXYZ(1, thread.anchor.x, thread.anchor.y, 0.08);
      positions.needsUpdate = true;
      (thread.line.geometry as THREE.BufferGeometry).computeBoundingSphere();
    }
  }

  getStatus() {
    return { counts: this.fighters.map((_, index) => this.threads.filter(thread => thread.owner === index).length), winner: this.winner };
  }

  dispose() {
    this.reset();
    this.scene.clear();
    this.threadGeometry.dispose();
  }
}
