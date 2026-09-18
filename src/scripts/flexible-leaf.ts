import { BufferAttribute, DynamicDrawUsage, Mesh, type Object3D } from 'three';

/** Deform the modeled leaf, including its thin edge, without changing its UVs. */
export class FlexibleLeaf {
  private parts: { mesh: Mesh; rest: Float32Array; lit: boolean }[] = [];
  private previous = -1;

  constructor(leaf: Object3D) {
    leaf.traverse(object => {
      if (!(object instanceof Mesh) || !['LeafFront', 'LeafBack', 'GlassThickness'].includes(object.name)) return;
      const position = object.geometry.getAttribute('position');
      const rest = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        rest.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
      }
      if (position instanceof BufferAttribute) position.setUsage(DynamicDrawUsage);
      // The original flat bounds do not include the curved page.
      object.frustumCulled = false;
      this.parts.push({ mesh: object, rest, lit: object.name === 'GlassThickness' });
    });
  }

  deform(progress: number) {
    if (progress === this.previous) return;
    this.previous = progress;
    const energy = Math.pow(Math.max(0, Math.sin(Math.PI * progress)), 1.2);
    for (const { mesh, rest, lit } of this.parts) {
      const position = mesh.geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const x = rest[i * 3], y = rest[i * 3 + 1], thickness = rest[i * 3 + 2];
        if (energy < .000001) {
          position.setXYZ(i, x, y, thickness);
          continue;
        }
        // Each horizontal strip follows a circular arc of the original length.
        // The upper corner trails slightly more, creating a gentle diagonal curl.
        // x=0 stays pinned; both resting poses recover the exact exported mesh.
        const height = Math.max(0, Math.min(1, y / .625 + .5));
        const bend = .9 * energy * (.82 + .36 * height);
        const angle = bend * (x / .5);
        const radius = .5 / bend;
        const sine = Math.sin(angle), cosine = Math.cos(angle);
        position.setXYZ(i,
          radius * sine + thickness * sine,
          y,
          -radius * (1 - cosine) + thickness * cosine,
        );
      }
      position.needsUpdate = true;
      // The optical faces do not use lighting normals; the polished edge does.
      if (lit) mesh.geometry.computeVertexNormals();
    }
  }
}
