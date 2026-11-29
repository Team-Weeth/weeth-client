import { Vector3 } from 'three';
import { buildClayGeometry, clayField, sampleClayGrid } from '@/lib/minigame/clayMesh';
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

  it('얇은 타원체도 블록 단축 경로가 격자 점의 부호를 바꾸지 않는다', () => {
    // 근사 거리값이 실제 거리보다 크게 나오는 가늘고 긴 타원체
    const { values, exact } = sampleClayGrid(
      [{ kind: 'ellipsoid', center: [0, 0, 0], radii: [1, 0.03, 0.03], color: '#ffffff' }],
      0.01,
    );

    const wrong = values.filter((value, i) => value < 0 !== exact[i] < 0).length;
    expect(wrong).toBe(0);
  });

  it('뒤에 오는 도형의 blend 반경 안에서는 앞 도형의 거리를 상자 거리로 대신하지 않는다', () => {
    const field = clayField(
      [
        {
          kind: 'ellipsoid',
          center: [0, 0, 0],
          radii: [0.1, 0.1, 0.1],
          color: '#ffffff',
          keep: [[{ normal: [1, 0, 0], offset: 0 }]],
        },
        {
          kind: 'ellipsoid',
          center: [0.241, 0, 0],
          radii: [0.1, 0.1, 0.1],
          color: '#ffffff',
          blend: 0.1,
        },
      ],
      0.01,
    );

    // 정확한 값은 약 +0.001(두 도형 밖). 상자 거리(0.04)로 대신하면 음수(안쪽)가 된다.
    expect(field(0.14, 0, 0)).toBeGreaterThan(0);
  });
});
