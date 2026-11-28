import * as THREE from 'three';

export interface DominoOptions {
  count: number;
  spacing: number;
  force: number;
}

interface DominoBody {
  pivot: THREE.Group;
  angle: number;
  angularVelocity: number;
  triggered: boolean;
}

const COLORS = ['#a78bfa', '#67e8f9', '#f0abfc', '#fbbf24', '#818cf8'];

export class DominoScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(38, 9 / 16, 0.1, 100);
  private bodies: DominoBody[] = [];
  private readonly options: DominoOptions;
  private running = true;
  private readonly height = 0.82;
  private readonly width = 0.22;
  private readonly depth = 0.15;
  private readonly gravity = 10.5;
  private readonly geometry = new THREE.BoxGeometry(this.width, this.height, this.depth);
  private readonly materials = COLORS.map(color => new THREE.MeshStandardMaterial({
    color, metalness: 0.38, roughness: 0.24, emissive: color, emissiveIntensity: 0.12,
  }));

  constructor(options: Partial<DominoOptions> = {}) {
    this.options = {
      count: Math.min(48, Math.max(8, Math.round(options.count ?? 28))),
      spacing: Math.min(0.5, Math.max(0.24, options.spacing ?? 0.34)),
      force: Math.min(2.5, Math.max(0.7, options.force ?? 1.25)),
    };
    this.scene.background = new THREE.Color('#090a0f');
    this.camera.position.set(0, 0, this.cameraDistance());
    this.camera.lookAt(0, 0, 0);
    this.scene.add(new THREE.AmbientLight(0xffffff, 1.35));
    const key = new THREE.PointLight('#9b7cff', 38, 30);
    key.position.set(-4, 5, 7);
    this.scene.add(key);
    const fill = new THREE.PointLight('#43d9ff', 22, 25);
    fill.position.set(4, -3, 5);
    this.scene.add(fill);
    const rim = new THREE.PointLight('#ff77c8', 15, 22);
    rim.position.set(0, 4, -3);
    this.scene.add(rim);
    this.build();
    this.reset();
  }

  private cameraDistance() {
    const totalHeight = (this.options.count - 1) * this.options.spacing + this.height + 1.2;
    return Math.max(13, totalHeight / (2 * Math.tan(THREE.MathUtils.degToRad(19))) * 1.08);
  }

  private build() {
    const totalHeight = (this.options.count - 1) * this.options.spacing;
    for (let i = 0; i < this.options.count; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(i % 2 === 0 ? -0.035 : 0.035, totalHeight / 2 - i * this.options.spacing, 0);
      const body = new THREE.Mesh(this.geometry, this.materials[i % this.materials.length]);
      body.position.y = this.height / 2;
      body.castShadow = true;
      pivot.add(body);
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(this.width * 0.72, 0.035, this.depth * 1.02),
        new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.2, roughness: 0.2, emissive: '#ffffff', emissiveIntensity: 0.18 }),
      );
      cap.position.set(0, this.height * 0.82, 0);
      pivot.add(cap);
      this.scene.add(pivot);
      this.bodies.push({ pivot, angle: 0, angularVelocity: 0, triggered: false });
    }
  }

  updateOptions(patch: Partial<DominoOptions>) {
    const next = { ...this.options, ...patch };
    if (next.count !== this.options.count || next.spacing !== this.options.spacing) {
      // Layout changes require a fresh scene; the viewport recreates it on parameter edits.
      return;
    }
  }

  update(deltaSeconds: number) {
    if (!this.running) return;
    let remaining = Math.min(deltaSeconds, 0.05);
    const step = 1 / 120;
    while (remaining >= step) {
      this.step(step);
      remaining -= step;
    }
  }

  private step(dt: number) {
    for (let i = 0; i < this.bodies.length; i++) {
      const body = this.bodies[i];
      if (!body.triggered) continue;
      const acceleration = this.gravity * Math.sin(Math.min(body.angle, 1.25)) / this.height;
      body.angularVelocity += acceleration * dt;
      body.angularVelocity *= Math.exp(-0.9 * dt);
      body.angle = Math.min(Math.PI / 2, body.angle + body.angularVelocity * dt);
      body.pivot.rotation.z = -body.angle;
      if (i + 1 < this.bodies.length && body.angle > 0.24) {
        const next = this.bodies[i + 1];
        if (!next.triggered) {
          next.triggered = true;
          next.angularVelocity = this.options.force * 1.15;
        }
      }
    }
  }

  play() { this.running = true; }
  pause() { this.running = false; }

  reset() {
    this.bodies.forEach((body, index) => {
      body.angle = 0;
      body.angularVelocity = 0;
      body.triggered = index === 0;
      body.pivot.rotation.set(0, 0, 0);
    });
    if (this.bodies[0]) this.bodies[0].angularVelocity = this.options.force;
  }

  dispose() {
    this.scene.traverse(object => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    this.geometry.dispose();
    this.materials.forEach(material => material.dispose());
    this.scene.traverse(object => {
      if (object instanceof THREE.Mesh) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => {
          if (!this.materials.includes(material as THREE.MeshStandardMaterial)) material.dispose();
        });
      }
    });
  }
}
