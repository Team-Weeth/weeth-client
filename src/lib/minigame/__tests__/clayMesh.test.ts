import { Vector3 } from 'three';
import { buildClayGeometry } from '@/lib/minigame/clayMesh';
import type { BufferGeometry } from 'three';

function triangles(geometry: BufferGeometry) {
  const position = geometry.getAttribute('position');
  const index = geometry.index!;
  return Array.from({ length: index.count / 3 }, (_, t) =>
    [0, 1, 2].map((c) => new Vector3().fromBufferAttribute(position, index.getX(t * 3 + c))),
  );
}

describe('buildClayGeometry', () => {
  it('구를 바깥을 향한 면으로 감싼다', () => {
    const geometry = buildClayGeometry(
      [{ kind: 'ellipsoid', center: [0, 0, 0], radii: [0.1, 0.1, 0.1], color: '#ffffff' }],
      0.01,
    );

    const faces = triangles(geometry);
    expect(faces.length).toBeGreaterThan(100);
    for (const [a, b, c] of faces) {
      const normal = b.clone().sub(a).cross(c.clone().sub(a));
      const centroid = a.clone().add(b).add(c).divideScalar(3);
      expect(normal.dot(centroid)).toBeGreaterThan(0);
      expect(centroid.length()).toBeCloseTo(0.1, 2);
    }
  });

  it('녹여 붙인 두 도형은 가까운 도형의 색을 정점 색으로 받는다', () => {
    const geometry = buildClayGeometry(
      [
        { kind: 'ellipsoid', center: [-0.08, 0, 0], radii: [0.1, 0.1, 0.1], color: '#ff0000' },
        {
          kind: 'ellipsoid',
          center: [0.08, 0, 0],
          radii: [0.1, 0.1, 0.1],
          color: '#0000ff',
          blend: 0.03,
        },
      ],
      0.01,
    );
    const position = geometry.getAttribute('position');
    const color = geometry.getAttribute('color');

    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      if (x < -0.05) expect(color.getX(i)).toBe(1);
      if (x > 0.05) expect(color.getZ(i)).toBe(1);
    }
  });

  it('keep 평면 바깥은 잘라 낸다', () => {
    const geometry = buildClayGeometry(
      [
        {
          kind: 'ellipsoid',
          center: [0, 0, 0],
          radii: [0.1, 0.1, 0.1],
          color: '#ffffff',
          keep: [[{ normal: [0, -1, 0], offset: 0 }]],
        },
      ],
      0.01,
    );
    geometry.computeBoundingBox();

    expect(geometry.boundingBox!.min.y).toBeGreaterThan(-0.01);
  });
});
