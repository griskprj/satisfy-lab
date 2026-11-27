import * as THREE from 'three';

export type RingPalette = 'violet' | 'ice' | 'fire' | 'mono' | 'pastel';
export type RingDirection = 'alternating' | 'clockwise' | 'counterclockwise';
export interface RingOverride { radius?: number; gapAngle?: number; thickness?: number; speedMultiplier?: number; direction?: RingDirection; color?: string; }
export interface RingBreakerOptions { ringCount: number; ballSpeed: number; gapAngle: number; palette: RingPalette; ringThickness: number; ringRotationSpeed: number; ringDirection: RingDirection; ringOverrides: RingOverride[]; }
const PALETTES: Record<RingPalette, string[]> = {
  violet: ['#a78bfa', '#67e8f9', '#f0abfc', '#fbbf24'],
  ice: ['#a5f3fc', '#38bdf8', '#818cf8', '#e0f2fe'],
  fire: ['#fde68a', '#fb923c', '#f43f5e', '#facc15'],
  mono: ['#f8fafc', '#cbd5e1', '#94a3b8', '#64748b'],
  pastel: ['#f9a8d4', '#c4b5fd', '#a5f3fc', '#fde68a'],
};
const DEFAULTS: RingBreakerOptions = { ringCount: 7, ballSpeed: 1, gapAngle: Math.PI / 3.2, palette: 'violet', ringThickness: 0.045, ringRotationSpeed: 1, ringDirection: 'alternating', ringOverrides: [] };
const TAU = Math.PI * 2;
const wrapAngle = (a: number) => ((a % TAU) + TAU) % TAU;
interface RingData { group: THREE.Group; radius: number; speed: number; popped: boolean; color: THREE.Color; gapAngle: number; thickness: number; }
interface Particle { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number; maxLife: number; }
interface RingFragment { mesh: THREE.Mesh; velocity: THREE.Vector3; spin: number; life: number; maxLife: number; }

export class RingBreakerScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.1, 100);
  readonly ball: THREE.Mesh;
  private rings: RingData[] = [];
  private particles: Particle[] = [];
  private fragments: RingFragment[] = [];
  private elapsed = 0;
  private running = true;
  private options: RingBreakerOptions;
  private readonly ballRadius = 0.17;
  private ballScale = 1;
  private readonly gravity = 10.5;
  private readonly bounceSpeed = 6.8;
  private readonly particleGeometry = new THREE.SphereGeometry(0.035, 8, 8);
  private readonly ballVelocity = new THREE.Vector2(0, 0);
  private accumulator = 0;
  private readonly fixedStep = 1 / 120;

  constructor(options: Partial<RingBreakerOptions> = {}) {
    this.options = { ...DEFAULTS, ...options };
    this.scene.background = new THREE.Color('#090a0f');
    this.camera.position.set(0, 0, 17);
    this.camera.lookAt(0, 0, 0);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.25));
    const key = new THREE.PointLight('#9b7cff', 42, 30); key.position.set(-5, 6, 8); this.scene.add(key);
    const fill = new THREE.PointLight('#43d9ff', 25, 25); fill.position.set(5, -4, 5); this.scene.add(fill);
    const rim = new THREE.PointLight('#ff77c8', 16, 22); rim.position.set(0, 5, -3); this.scene.add(rim);
    const ballMaterial = new THREE.MeshStandardMaterial({ color: '#fffaff', metalness: 0.28, roughness: 0.13, emissive: '#9b7cff', emissiveIntensity: 0.55 });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(this.ballRadius, 32, 24), ballMaterial);
    this.ball.castShadow = true;
    this.scene.add(this.ball);
    this.buildRings();
    this.fitCamera();
    this.reset();
  }

  private fitCamera() {
    const configuredOuterRadius = Math.max(...Array.from({ length: this.options.ringCount }, (_, i) => this.options.ringOverrides[i]?.radius ?? (1.05 + i * 0.58)));
    const outerRadius = configuredOuterRadius + 0.8;
    this.camera.position.z = Math.max(17, outerRadius * 3.2);
    this.camera.updateProjectionMatrix();
  }

  private buildRings() {
    const colors = PALETTES[this.options.palette];
    for (let i = 0; i < this.options.ringCount; i++) {
      const group = new THREE.Group();
      const override = this.options.ringOverrides[i] ?? {};
      const radius = override.radius ?? (1.05 + i * 0.58);
      const color = new THREE.Color(override.color ?? colors[i % colors.length]);
      const thickness = override.thickness ?? this.options.ringThickness;
      const gapAngle = override.gapAngle ?? this.options.gapAngle;
      const geometry = new THREE.TorusGeometry(radius, thickness, 12, 220, TAU - gapAngle);
      const material = new THREE.MeshStandardMaterial({ color, metalness: 0.58, roughness: 0.24, emissive: color, emissiveIntensity: 0.22 });
      group.add(new THREE.Mesh(geometry, material));
      group.rotation.z = 0;
      this.scene.add(group);
      const direction = override.direction ?? this.options.ringDirection;
      const directionSign = direction === 'clockwise' ? -1 : direction === 'counterclockwise' ? 1 : (i % 2 ? -1 : 1);
      const speed = directionSign * (0.72 + i * 0.11) * this.options.ringRotationSpeed * (override.speedMultiplier ?? 1);
      this.rings.push({ group, radius, speed, popped: false, color, gapAngle, thickness });
    }
  }

  private disposeParticles() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      (p.mesh.material as THREE.Material).dispose();
    }
    this.particles = [];
  }

  private disposeFragments() {
    for (const fragment of this.fragments) {
      this.scene.remove(fragment.mesh);
      fragment.mesh.geometry.dispose();
      (fragment.mesh.material as THREE.Material).dispose();
    }
    this.fragments = [];
  }

  private rebuildRings() {
    for (const ring of this.rings) {
      this.scene.remove(ring.group);
      ring.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach(m => m.dispose());
        }
      });
    }
    this.rings = [];
    this.disposeParticles();
    this.disposeFragments();
    this.buildRings();
    this.fitCamera();
    this.reset();
  }

  updateOptions(patch: Partial<RingBreakerOptions>) {
    const next = { ...this.options, ...patch };
    const ringsChanged = next.ringCount !== this.options.ringCount
      || next.gapAngle !== this.options.gapAngle
      || next.palette !== this.options.palette
      || next.ringThickness !== this.options.ringThickness
      || next.ringRotationSpeed !== this.options.ringRotationSpeed
      || next.ringDirection !== this.options.ringDirection
      || next.ringOverrides !== this.options.ringOverrides;
    this.options = next;
    if (ringsChanged) this.rebuildRings();
  }

  private burst(ring: RingData) {
    ring.popped = true;
    ring.group.visible = false;
    const ballAngle = Math.atan2(this.ball.position.y, this.ball.position.x);
    const solidArc = TAU - ring.gapAngle;
    const segmentCount = 12;
    for (let i = 0; i < segmentCount; i++) {
      const segmentArc = (solidArc / segmentCount) * 0.88;
      const localMid = ((i + 0.5) / segmentCount) * solidArc;
      const worldMid = localMid + ring.group.rotation.z;
      const geometry = new THREE.TorusGeometry(ring.radius, ring.thickness * 1.12, 10, 20, segmentArc);
      geometry.translate(-ring.radius * Math.cos(segmentArc * 0.5), -ring.radius * Math.sin(segmentArc * 0.5), 0);
      const material = new THREE.MeshStandardMaterial({
        color: ring.color, emissive: ring.color, emissiveIntensity: 0.65,
        metalness: 0.5, roughness: 0.24, transparent: true, opacity: 1,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(Math.cos(worldMid) * ring.radius, Math.sin(worldMid) * ring.radius, 0.12);
      mesh.rotation.z = worldMid - segmentArc * 0.5;
      this.scene.add(mesh);
      const outward = new THREE.Vector3(Math.cos(worldMid), Math.sin(worldMid), 0);
      const tangent = new THREE.Vector3(-Math.sin(worldMid), Math.cos(worldMid), 0);
      const impulse = 1.2 + ((i * 7) % 5) * 0.24;
      const velocity = outward.multiplyScalar(impulse).add(tangent.multiplyScalar(((i % 3) - 1) * 0.55));
      velocity.z = ((i % 5) - 2) * 0.28;
      this.fragments.push({ mesh, velocity, spin: ((i % 2) ? 1 : -1) * (1.4 + (i % 4) * 0.45), life: 1.8, maxLife: 1.8 });
    }

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + ballAngle * 0.3;
      const material = new THREE.MeshStandardMaterial({ color: ring.color, emissive: ring.color, emissiveIntensity: 0.8, roughness: 0.3 });
      const mesh = new THREE.Mesh(this.particleGeometry, material);
      mesh.position.set(Math.cos(a) * ring.radius, Math.sin(a) * ring.radius, 0.12);
      this.scene.add(mesh);
      const impulse = 1.1 + ((i * 17) % 7) * 0.19;
      this.particles.push({ mesh, velocity: new THREE.Vector3(Math.cos(a) * impulse, Math.sin(a) * impulse, ((i % 5) - 2) * 0.22), life: 1.25, maxLife: 1.25 });
    }
  }

  private step(dt: number) {
    this.elapsed += dt;
    for (const ring of this.rings) if (!ring.popped) ring.group.rotation.z += ring.speed * dt;

    // Integrate gravity and remember the previous position for swept wall contacts.
    const previousX = this.ball.position.x;
    const previousY = this.ball.position.y;
    this.ballVelocity.y -= this.gravity * dt;
    this.ball.position.x += this.ballVelocity.x * dt;
    this.ball.position.y += this.ballVelocity.y * dt;

    // Treat each intact ring as a solid circular wall with a rotating opening.
    for (const ring of this.rings) {
      if (ring.popped) continue;
      const dx = this.ball.position.x;
      const dy = this.ball.position.y;
      const distance = Math.hypot(dx, dy);
      const contactRadius = ring.radius - this.ballRadius * this.ballScale - ring.thickness;
      const previousDistance = Math.hypot(previousX, previousY);

      // Only resolve a new outward crossing; this avoids repeatedly bouncing a ball
      // that is already travelling back toward the centre after a valid impact.
      if (distance < contactRadius || previousDistance > contactRadius) continue;

      const nx = dx / Math.max(distance, 0.0001);
      const ny = dy / Math.max(distance, 0.0001);
      const angle = wrapAngle(Math.atan2(ny, nx) - ring.group.rotation.z);
      const gapStart = TAU - ring.gapAngle;
      const insideGap = angle >= gapStart || angle <= 0.025;

      if (insideGap) {
        this.burst(ring);
        continue;
      }

      // Velocity of the rotating ring surface at the contact point.
      const surfaceVx = -ring.speed * this.ball.position.y;
      const surfaceVy = ring.speed * this.ball.position.x;
      const relativeVx = this.ballVelocity.x - surfaceVx;
      const relativeVy = this.ballVelocity.y - surfaceVy;
      const outwardSpeed = relativeVx * nx + relativeVy * ny;

      // Add a subtle squash-free size pulse on every solid ring impact.
      this.ballScale = Math.min(1.6, this.ballScale + 0.04);
      this.ball.scale.setScalar(this.ballScale);

      // Move the ball back to the inner contact surface before applying the impulse.
      this.ball.position.x = nx * (contactRadius - 0.008);
      this.ball.position.y = ny * (contactRadius - 0.008);

      // Keep the normal rebound speed constant on every wall contact.
      // The impulse is measured relative to the rotating ring surface, so faster
      // ring motion does not silently weaken or strengthen the bounce.
      const tangentX = -ny;
      const tangentY = nx;
      const randomDeflection = (Math.random() * 2 - 1) * Math.max(Math.abs(outwardSpeed), 0.5) * 0.16;
      this.ballVelocity.x += tangentX * randomDeflection;
      this.ballVelocity.y += tangentY * randomDeflection;

      // Apply the same inward normal speed after every impact.
      const relativeNormalSpeed =
        (this.ballVelocity.x - surfaceVx) * nx +
        (this.ballVelocity.y - surfaceVy) * ny;
      const normalCorrection = -this.bounceSpeed - relativeNormalSpeed;
      this.ballVelocity.x += nx * normalCorrection;
      this.ballVelocity.y += ny * normalCorrection;
    }

    // Small air drag; gravity remains dominant so the ball visibly falls.
    this.ballVelocity.multiplyScalar(Math.exp(-0.008 * dt));
    this.ball.rotation.x += dt * 3.4;
    this.ball.rotation.y += dt * 2.1;
    this.ball.rotation.z += dt * 2.8;
    this.ball.position.z = 0.18;

    // Once all rings are passed, reset the course and let the next run begin.
    const outer = Math.max(...Array.from({ length: this.options.ringCount }, (_, i) => this.options.ringOverrides[i]?.radius ?? (1.05 + i * 0.58))) + 0.8;
    if (this.ball.position.length() > outer) {
      this.reset();
    }

    for (let i = this.fragments.length - 1; i >= 0; i--) {
      const fragment = this.fragments[i];
      fragment.life -= dt;
      fragment.velocity.y -= 1.55 * dt;
      fragment.mesh.position.addScaledVector(fragment.velocity, dt);
      fragment.mesh.rotation.z += fragment.spin * dt;
      const material = fragment.mesh.material as THREE.MeshStandardMaterial;
      material.opacity = Math.max(0, fragment.life / fragment.maxLife);
      if (fragment.life <= 0) {
        this.scene.remove(fragment.mesh);
        fragment.mesh.geometry.dispose();
        material.dispose();
        this.fragments.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]; p.life -= dt;
      p.velocity.y -= 1.2 * dt; p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.scale.setScalar(Math.max(0.001, p.life / p.maxLife));
      if (p.life <= 0) { this.scene.remove(p.mesh); (p.mesh.material as THREE.Material).dispose(); this.particles.splice(i, 1); }
    }
  }

  update(deltaSeconds: number) {
    if (!this.running) return;
    this.accumulator += Math.min(deltaSeconds, 0.05) * this.options.ballSpeed;
    let steps = 0;
    while (this.accumulator >= this.fixedStep && steps < 8) {
      this.step(this.fixedStep);
      this.accumulator -= this.fixedStep;
      steps++;
    }
    if (steps === 8) this.accumulator = 0;
  }

  play() { this.running = true; }
  pause() { this.running = false; }

  reset() {
    this.elapsed = 0;
    this.accumulator = 0;
    this.ballVelocity.set(0, 0);
    this.ball.position.set(0, 0.38, 0.18);
    this.ball.rotation.set(0, 0, 0);
    this.ballScale = 1;
    this.ball.scale.setScalar(1);
    this.rings.forEach(r => { r.popped = false; r.group.visible = true; });
    this.disposeParticles();
    this.disposeFragments();
  }

  dispose() {
    this.disposeParticles();
    this.disposeFragments();
    this.particleGeometry.dispose();
    this.scene.traverse(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => m.dispose());
      }
    });
  }
}
