import * as THREE from 'three';

export interface StringBattleOptions {
  threadsPerBall: number;
  ballSpeed: number;
  ballCount: number;
}

type Fighter = {
  mesh: THREE.Mesh;
  position: THREE.Vector2;
  previousPosition: THREE.Vector2;
  velocity: THREE.Vector2;
  color: THREE.Color;
  alive: boolean;
};

type Thread = { owner: number; anchor: THREE.Vector2; line: THREE.Line; anchorMesh: THREE.Mesh; recentlyReleasedBy: number | null; returnLockout: number };

const COLORS = [0x9b7bff, 0x42d9ce, 0xff668c, 0xffc857, 0x5da9ff, 0x8bd450];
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
    this.options = { threadsPerBall: 4, ballSpeed: 1, ballCount: 3, ...options };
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

    const starts = Array.from({ length: this.options.ballCount }, (_, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / this.options.ballCount;
      return new THREE.Vector2(Math.cos(angle) * 1.65, Math.sin(angle) * 1.65);
    });
    starts.forEach((position, index) => {
      const color = new THREE.Color(COLORS[index]);
      const material = new THREE.MeshStandardMaterial({
        color, roughness: 0.22, metalness: 0.18,
        emissive: color.clone().multiplyScalar(0.28)
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS, 32, 24), material);
      mesh.position.set(position.x, position.y, 0.16);
      this.scene.add(mesh);
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / this.options.ballCount + Math.PI / 2 + 0.35;
      const velocity = new THREE.Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(2.25 * this.options.ballSpeed);
      this.fighters.push({ mesh, position: position.clone(), previousPosition: position.clone(), velocity, color, alive: true });
    });

    this.rebuildThreads();
  }

  private rebuildThreads() {
    for (const thread of this.threads) {
      this.scene.remove(thread.line, thread.anchorMesh);
      thread.line.geometry.dispose();
      (thread.line.material as THREE.Material).dispose();
      (thread.anchorMesh.material as THREE.Material).dispose();
    }
    this.threads = [];
    for (let owner = 0; owner < this.fighters.length; owner++) {
      for (let i = 0; i < this.options.threadsPerBall; i++) {
        const ownerAngle = -Math.PI / 2 + (owner * 2 * Math.PI) / this.fighters.length;
        const angle = ownerAngle + (i - (this.options.threadsPerBall - 1) / 2) * 0.24;
        const anchor = new THREE.Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(ARENA_RADIUS - 0.13);
        const geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0.1), new THREE.Vector3(anchor.x, anchor.y, 0.1)]);
        const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: COLORS[owner], transparent: true, opacity: 0.72 }));
        line.frustumCulled = false;
        const anchorMesh = new THREE.Mesh(this.threadGeometry, new THREE.MeshBasicMaterial({ color: COLORS[owner] }));
        anchorMesh.position.set(anchor.x, anchor.y, 0.12);
        this.scene.add(line, anchorMesh);
        this.threads.push({ owner, anchor, line, anchorMesh, recentlyReleasedBy: null, returnLockout: 0 });
      }
    }
    this.refreshThreadColors();
  }

  updateOptions(options: Partial<StringBattleOptions>) {
    const nextThreads = options.threadsPerBall === undefined
      ? this.options.threadsPerBall
      : THREE.MathUtils.clamp(Math.round(options.threadsPerBall), 1, 12);
    const nextBallCount = options.ballCount === undefined
      ? this.options.ballCount
      : THREE.MathUtils.clamp(Math.round(options.ballCount), 2, 6);
    const nextSpeed = options.ballSpeed === undefined
      ? this.options.ballSpeed
      : THREE.MathUtils.clamp(options.ballSpeed, 0.2, 3);
    const threadsChanged = nextThreads !== this.options.threadsPerBall;
    const ballCountChanged = nextBallCount !== this.options.ballCount;
    this.options = { ...this.options, threadsPerBall: nextThreads, ballSpeed: nextSpeed, ballCount: nextBallCount };
    if (ballCountChanged) this.reset();
    else if (threadsChanged) this.rebuildThreads();
    const targetSpeed = 2.25 * this.options.ballSpeed;
    for (const fighter of this.fighters) {
      if (fighter.alive && fighter.velocity.lengthSq() > 0) fighter.velocity.setLength(targetSpeed);
    }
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

    for (let i = 0; i < this.fighters.length; i++) {
      const fighter = this.fighters[i];
      if (!fighter.alive) continue;
      const targetSpeed = 2.25 * this.options.ballSpeed;
      fighter.previousPosition.copy(fighter.position);
      fighter.position.addScaledVector(fighter.velocity, dt);
      if (fighter.velocity.lengthSq() > 0) fighter.velocity.setLength(targetSpeed);
      const distance = fighter.position.length();
      const maxDistance = ARENA_RADIUS - BALL_RADIUS - 0.1;
      if (distance > maxDistance) {
        const normal = fighter.position.clone().normalize();
        fighter.position.copy(normal.multiplyScalar(maxDistance));
        const outward = fighter.velocity.dot(normal);
        if (outward > 0) {
          // Reflect from the arena, then add a small random angular deflection.
          // This breaks perfectly repeating trajectories without changing ball speed.
          fighter.velocity.addScaledVector(normal, -2 * outward);
          const bounceAngle = (Math.random() * 2 - 1) * 0.42;
          fighter.velocity.rotateAround(new THREE.Vector2(), bounceAngle);
          const inward = fighter.velocity.dot(normal);
          if (inward >= -0.04) fighter.velocity.addScaledVector(normal, -(inward + 0.04));
          fighter.velocity.setLength(targetSpeed);
        }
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
      }
    }

    // Test the ball's swept path in the moving thread owner's local frame.
    // Only the immediately previous owner gets a short return lockout; threads remain transferable.
    for (const thread of this.threads) {
      thread.returnLockout = Math.max(0, thread.returnLockout - dt);
      const owner = this.fighters[thread.owner];
      if (!owner?.alive) continue;
      for (let fighterIndex = 0; fighterIndex < this.fighters.length; fighterIndex++) {
        const fighter = this.fighters[fighterIndex];
        if (!fighter.alive || fighterIndex === thread.owner) continue;
        if (thread.returnLockout > 0 && fighterIndex === thread.recentlyReleasedBy) continue;
        const relativeStart = fighter.previousPosition.clone().sub(owner.previousPosition);
        const relativeEnd = fighter.position.clone().sub(owner.position);
        // The anchor is fixed in world space, so in the owner's moving frame it
        // must be offset by the owner's position (use the step midpoint).
        const ownerMidpoint = owner.previousPosition.clone().add(owner.position).multiplyScalar(0.5);
        const relativeAnchor = thread.anchor.clone().sub(ownerMidpoint);
        if (this.distanceBetweenSegments(relativeStart, relativeEnd, new THREE.Vector2(0, 0), relativeAnchor) <= BALL_RADIUS + 0.045) {
          this.captureThread(thread, fighterIndex);
          break;
        }
      }
    }

    // Every active ball keeps the same constant speed.
    for (const fighter of this.fighters) {
      if (fighter.alive && fighter.velocity.lengthSq() > 0) fighter.velocity.setLength(2.25 * this.options.ballSpeed);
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

  private distanceToSegment(point: THREE.Vector2, start: THREE.Vector2, end: THREE.Vector2) {
    const segment = end.clone().sub(start);
    const lengthSquared = segment.lengthSq();
    if (lengthSquared < 1e-8) return point.distanceTo(start);
    const t = THREE.MathUtils.clamp(point.clone().sub(start).dot(segment) / lengthSquared, 0, 1);
    const closest = start.clone().addScaledVector(segment, t);
    return point.distanceTo(closest);
  }


  private distanceBetweenSegments(a0: THREE.Vector2, a1: THREE.Vector2, b0: THREE.Vector2, b1: THREE.Vector2) {
    const orient = (p: THREE.Vector2, q: THREE.Vector2, r: THREE.Vector2) =>
      (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const onSegment = (p: THREE.Vector2, q: THREE.Vector2, r: THREE.Vector2) =>
      q.x >= Math.min(p.x, r.x) - 1e-8 && q.x <= Math.max(p.x, r.x) + 1e-8 &&
      q.y >= Math.min(p.y, r.y) - 1e-8 && q.y <= Math.max(p.y, r.y) + 1e-8;
    const o1 = orient(a0, a1, b0);
    const o2 = orient(a0, a1, b1);
    const o3 = orient(b0, b1, a0);
    const o4 = orient(b0, b1, a1);
    const crosses = ((o1 > 1e-8 && o2 < -1e-8) || (o1 < -1e-8 && o2 > 1e-8)) &&
      ((o3 > 1e-8 && o4 < -1e-8) || (o3 < -1e-8 && o4 > 1e-8));
    if (crosses ||
      (Math.abs(o1) <= 1e-8 && onSegment(a0, b0, a1)) ||
      (Math.abs(o2) <= 1e-8 && onSegment(a0, b1, a1)) ||
      (Math.abs(o3) <= 1e-8 && onSegment(b0, a0, b1)) ||
      (Math.abs(o4) <= 1e-8 && onSegment(b0, a1, b1))) return 0;
    return Math.min(
      this.distanceToSegment(a0, b0, b1),
      this.distanceToSegment(a1, b0, b1),
      this.distanceToSegment(b0, a0, a1),
      this.distanceToSegment(b1, a0, a1)
    );
  }

  private captureThread(thread: Thread, newOwner: number) {
    if (thread.owner === newOwner) return;
    thread.recentlyReleasedBy = thread.owner;
    thread.returnLockout = 0.45;
    thread.owner = newOwner;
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
