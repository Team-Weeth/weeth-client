import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Vector3 } from 'three';

/**
 * 도형 여러 개를 부드럽게 녹여 붙인 하나의 표면(SDF)으로 만들고 Surface Nets로 폴리곤화한다.
 * 도형마다 따로 그리면 이음매와 겹친 면이 보이는데, 이 방식은 이음매 없는 클레이 덩어리가 되고
 * 정점을 공유하는 인덱스 도형이라 같은 모양을 도형 여러 개로 그릴 때보다 정점 수도 적다.
 */

export type Vec3 = [number, number, number];

/** 먼저 거리를 재 보는 격자 묶음 크기(칸 수) */
const BLOCK = 4;

/** 이 평면들을 모두 만족하는(n·p ≤ o) 영역. 여러 개를 주면 그중 하나라도 만족하면 남긴다. */
export interface ClayPlane {
  normal: Vec3;
  offset: number;
}

interface ClayShapeBase {
  color: string;
  /** 앞서 넣은 도형과 녹여 붙이는 반경. 클수록 이음매가 둥글게 차오른다. */
  blend?: number;
  /** 도형을 평면으로 잘라 일부만 남긴다(머리카락처럼 머리 일부만 덮는 껍질). */
  keep?: ClayPlane[][];
  /** keep으로 자른 모서리를 둥글리는 반경 */
  keepBlend?: number;
}

export type ClayShape = ClayShapeBase &
  (
    | { kind: 'ellipsoid'; center: Vec3; radii: Vec3; rotation?: Vec3 }
    | { kind: 'capsule'; from: Vec3; to: Vec3; radius: number }
    | {
        /** 굵기가 from → to로 가늘어지는 캡슐. 머리카락 가닥에 쓴다. */
        kind: 'lock';
        from: Vec3;
        to: Vec3;
        radius: number;
        tip: number;
      }
    | { kind: 'torus'; center: Vec3; major: number; minor: number; scale?: Vec3 }
    | {
        kind: 'roundBox';
        center: Vec3;
        half: Vec3;
        radius: number;
      }
    | {
        /** y축 원뿔대. bottom·top 반지름이 같으면 원기둥이다. */
        kind: 'cone';
        center: Vec3;
        height: number;
        bottom: number;
        top: number;
        rounding: number;
        scale?: Vec3;
      }
  );

interface Compiled {
  shape: ClayShape;
  color: Color;
  /** 도형을 감싸는 상자 */
  min: Vec3;
  max: Vec3;
  /** 상자에서 이보다 멀면 정확한 거리를 재지 않는다. 녹여 붙이는 반경보다 커야 표면이 상자 면으로 부풀지 않는다. */
  reach: number;
  /** 회전한 타원체의 역회전 행렬(열 우선 3x3) */
  inverse?: number[];
  /** torus·cone의 축별 배율과 그 최솟값(거리 보정용) */
  scale: Vec3;
  minScale: number;
  keep?: { normal: Vec3; offset: number }[][];
}

function smin(a: number, b: number, k: number) {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function smax(a: number, b: number, k: number) {
  return -smin(-a, -b, k);
}

function length3(x: number, y: number, z: number) {
  return Math.sqrt(x * x + y * y + z * z);
}

function ellipsoid(x: number, y: number, z: number, r: Vec3) {
  const k0 = length3(x / r[0], y / r[1], z / r[2]);
  const k1 = length3(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
  return k1 === 0 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
}

/** 양 끝 반지름이 다른 캡슐(Inigo Quilez의 sdRoundCone) */
function lock(x: number, y: number, z: number, a: Vec3, b: Vec3, r1: number, r2: number) {
  const bax = b[0] - a[0];
  const bay = b[1] - a[1];
  const baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  const pax = x - a[0];
  const pay = y - a[1];
  const paz = z - a[2];
  const py = pax * bax + pay * bay + paz * baz;
  const pz = py - l2;
  const xx = pax * l2 - bax * py;
  const xy = pay * l2 - bay * py;
  const xz = paz * l2 - baz * py;
  const x2 = xx * xx + xy * xy + xz * xz;
  const y2 = py * py * l2;
  const z2 = pz * pz * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(pz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(py) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + py * rr) * il2 - r1;
}

function capsule(x: number, y: number, z: number, a: Vec3, b: Vec3, r: number) {
  const px = x - a[0];
  const py = y - a[1];
  const pz = z - a[2];
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return length3(px - bx * t, py - by * t, pz - bz * t) - r;
}

function roundBox(x: number, y: number, z: number, half: Vec3, r: number) {
  const qx = Math.abs(x) - half[0] + r;
  const qy = Math.abs(y) - half[1] + r;
  const qz = Math.abs(z) - half[2] + r;
  return (
    length3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) +
    Math.min(Math.max(qx, qy, qz), 0) -
    r
  );
}

/** 둥근 원뿔대(Inigo Quilez의 sdCappedCone에 모서리 둥글림을 더함). 원점은 높이 가운데다. */
function cone(x: number, y: number, z: number, h: number, r1: number, r2: number, round: number) {
  const hh = h / 2 - round;
  const a = r1 - round;
  const b = r2 - round;
  const qx = Math.sqrt(x * x + z * z);
  const k1x = b;
  const k1y = hh;
  const k2x = b - a;
  const k2y = 2 * hh;
  const cax = qx - Math.min(qx, y < 0 ? a : b);
  const cay = Math.abs(y) - hh;
  const t = Math.min(
    1,
    Math.max(0, ((k1x - qx) * k2x + (k1y - y) * k2y) / (k2x * k2x + k2y * k2y)),
  );
  const cbx = qx - k1x + k2x * t;
  const cby = y - k1y + k2y * t;
  const s = cbx < 0 && cay < 0 ? -1 : 1;
  return s * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - round;
}

function compile(shape: ClayShape, cell: number): Compiled {
  let reach: Vec3;
  let center: Vec3;
  let inverse: number[] | undefined;
  switch (shape.kind) {
    case 'ellipsoid': {
      center = shape.center;
      const r = Math.max(...shape.radii);
      reach = shape.rotation ? [r, r, r] : shape.radii;
      if (shape.rotation) {
        const m = new Matrix4().makeRotationFromEuler(new Euler(...shape.rotation)).invert();
        const e = m.elements;
        inverse = [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10]];
      }
      break;
    }
    case 'capsule':
    case 'lock': {
      const { from: a, to: b } = shape;
      const r = shape.kind === 'lock' ? Math.max(shape.radius, shape.tip) : shape.radius;
      center = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      reach = [
        Math.abs(a[0] - b[0]) / 2 + r,
        Math.abs(a[1] - b[1]) / 2 + r,
        Math.abs(a[2] - b[2]) / 2 + r,
      ];
      break;
    }
    case 'torus': {
      const s = shape.scale ?? [1, 1, 1];
      center = shape.center;
      const r = shape.major + shape.minor;
      reach = [r * s[0], shape.minor * s[1], r * s[2]];
      break;
    }
    case 'roundBox':
      center = shape.center;
      reach = shape.half;
      break;
    case 'cone': {
      const s = shape.scale ?? [1, 1, 1];
      center = shape.center;
      const r = Math.max(shape.bottom, shape.top);
      reach = [r * s[0], (shape.height / 2) * s[1], r * s[2]];
      break;
    }
  }
  return {
    shape,
    color: new Color(shape.color),
    min: [0, 1, 2].map((i) => center[i] - reach[i]) as Vec3,
    max: [0, 1, 2].map((i) => center[i] + reach[i]) as Vec3,
    reach: (shape.blend ?? 0) + cell * 3,
    inverse,
    scale: 'scale' in shape && shape.scale ? shape.scale : [1, 1, 1],
    minScale: 'scale' in shape && shape.scale ? Math.min(...shape.scale) : 1,
    keep: shape.keep?.map((group) =>
      group.map(({ normal, offset }) => {
        const n = new Vector3(...normal);
        const len = n.length();
        return { normal: n.divideScalar(len).toArray() as Vec3, offset: offset / len };
      }),
    ),
  };
}

function distance(c: Compiled, x: number, y: number, z: number) {
  const shape = c.shape;
  let d: number;
  switch (shape.kind) {
    case 'ellipsoid': {
      let px = x - shape.center[0];
      let py = y - shape.center[1];
      let pz = z - shape.center[2];
      const m = c.inverse;
      if (m) {
        const rx = m[0] * px + m[3] * py + m[6] * pz;
        const ry = m[1] * px + m[4] * py + m[7] * pz;
        const rz = m[2] * px + m[5] * py + m[8] * pz;
        px = rx;
        py = ry;
        pz = rz;
      }
      d = ellipsoid(px, py, pz, shape.radii);
      break;
    }
    case 'capsule':
      d = capsule(x, y, z, shape.from, shape.to, shape.radius);
      break;
    case 'lock':
      d = lock(x, y, z, shape.from, shape.to, shape.radius, shape.tip);
      break;
    case 'torus': {
      const s = c.scale;
      const min = c.minScale;
      const px = (x - shape.center[0]) / s[0];
      const py = (y - shape.center[1]) / s[1];
      const pz = (z - shape.center[2]) / s[2];
      const q = Math.sqrt(px * px + pz * pz) - shape.major;
      d = (Math.sqrt(q * q + py * py) - shape.minor) * min;
      break;
    }
    case 'roundBox':
      d = roundBox(
        x - shape.center[0],
        y - shape.center[1],
        z - shape.center[2],
        shape.half,
        shape.radius,
      );
      break;
    case 'cone': {
      const s = c.scale;
      const min = c.minScale;
      d =
        cone(
          (x - shape.center[0]) / s[0],
          (y - shape.center[1]) / s[1],
          (z - shape.center[2]) / s[2],
          shape.height,
          shape.bottom,
          shape.top,
          shape.rounding,
        ) * min;
      break;
    }
  }
  if (c.keep) {
    let region = Infinity;
    for (let g = 0; g < c.keep.length; g += 1) {
      const group = c.keep[g];
      let inside = -Infinity;
      for (let p = 0; p < group.length; p += 1) {
        const n = group[p].normal;
        inside = Math.max(inside, n[0] * x + n[1] * y + n[2] * z - group[p].offset);
      }
      region = Math.min(region, inside);
    }
    d = smax(d, region, shape.keepBlend ?? 0);
  }
  return d;
}

/** 녹여 붙인 표면까지의 거리 */
function field(shapes: Compiled[], x: number, y: number, z: number) {
  let d = Infinity;
  for (let i = 0; i < shapes.length; i += 1) {
    const c = shapes[i];
    // 상자에서 충분히 멀면 상자까지의 거리로 대신한다. 실제 거리보다 작지만 녹여 붙이는 반경보다 커서
    // 표면 모양에는 영향이 없고, 부호만 맞으면 되는 먼 격자점 값으로는 충분하다.
    const ox = Math.max(c.min[0] - x, 0, x - c.max[0]);
    const oy = Math.max(c.min[1] - y, 0, y - c.max[1]);
    const oz = Math.max(c.min[2] - z, 0, z - c.max[2]);
    const box = length3(ox, oy, oz);
    const di = box > c.reach ? box : distance(c, x, y, z);
    d = i === 0 ? di : smin(d, di, c.shape.blend ?? 0);
  }
  return d;
}

/**
 * 표면 점의 색. 가장 가까운 도형의 색을 쓰되, 거리 차가 band 안인 도형끼리는 섞는다.
 * 격자가 거칠어 가장 가까운 색 하나만 고르면 색 경계가 계단처럼 깨지기 때문이다.
 */
function colorAt(shapes: Compiled[], x: number, y: number, z: number, band: number, out: Color) {
  const distances = shapes.map((c) => distance(c, x, y, z));
  const nearest = Math.min(...distances);
  let total = 0;
  out.setRGB(0, 0, 0);
  shapes.forEach((c, i) => {
    const t = 1 - (distances[i] - nearest) / band;
    if (t <= 0) return;
    const weight = t * t;
    out.r += c.color.r * weight;
    out.g += c.color.g * weight;
    out.b += c.color.b * weight;
    total += weight;
  });
  return out.multiplyScalar(1 / total);
}

/** 도형들을 녹여 붙인 표면까지의 거리 함수. 다른 도형을 이 표면 위에 올릴 때 쓴다. */
export function clayField(shapes: ClayShape[], cell: number) {
  const compiled = shapes.map((shape) => compile(shape, cell));
  return (x: number, y: number, z: number) => field(compiled, x, y, z);
}

/**
 * 도형들을 녹여 붙인 표면을 cell 간격 격자로 폴리곤화한다(Naive Surface Nets).
 * 결과는 position·normal·color가 있는 인덱스 도형이다.
 */
export function buildClayGeometry(shapes: ClayShape[], cell: number) {
  const compiled = shapes.map((shape) => compile(shape, cell));
  const pad = Math.max(...compiled.map((c) => c.reach));
  const min = [0, 1, 2].map((i) => Math.min(...compiled.map((c) => c.min[i])) - pad);
  const max = [0, 1, 2].map((i) => Math.max(...compiled.map((c) => c.max[i])) + pad);
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / cell) + 1);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);

  // 격자를 BLOCK 칸 묶음으로 나눠 가운데 거리만 먼저 잰다. 표면이 묶음 밖에 있으면
  // 묶음 전체의 부호가 같으므로 가운데 값으로 채우고 칸마다 재지 않는다.
  const values = new Float32Array(nx * ny * nz);
  const skip = BLOCK * cell * Math.sqrt(3) * 0.75;
  for (let bk = 0; bk < nz; bk += BLOCK)
    for (let bj = 0; bj < ny; bj += BLOCK)
      for (let bi = 0; bi < nx; bi += BLOCK) {
        const ek = Math.min(bk + BLOCK, nz - 1);
        const ej = Math.min(bj + BLOCK, ny - 1);
        const ei = Math.min(bi + BLOCK, nx - 1);
        const center = field(
          compiled,
          min[0] + ((bi + ei) / 2) * cell,
          min[1] + ((bj + ej) / 2) * cell,
          min[2] + ((bk + ek) / 2) * cell,
        );
        const far = Math.abs(center) > skip;
        for (let k = bk; k <= ek; k += 1)
          for (let j = bj; j <= ej; j += 1)
            for (let i = bi; i <= ei; i += 1)
              values[at(i, j, k)] = far
                ? center
                : field(compiled, min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
      }

  const cellVertex = new Int32Array(nx * ny * nz).fill(-1);
  const positions: number[] = [];
  const corners = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
    [0, 0, 1],
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
  ];
  const edges = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k += 1)
    for (let j = 0; j < ny - 1; j += 1)
      for (let i = 0; i < nx - 1; i += 1) {
        let inside = 0;
        for (let c = 0; c < 8; c += 1) {
          v[c] = values[at(i + corners[c][0], j + corners[c][1], k + corners[c][2])];
          if (v[c] < 0) inside += 1;
        }
        if (inside === 0 || inside === 8) continue;
        // 부호가 바뀌는 모서리의 교차점 평균에 정점을 둔다.
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let count = 0;
        for (let edge = 0; edge < 12; edge += 1) {
          const a = edges[edge][0];
          const b = edges[edge][1];
          if (v[a] < 0 === v[b] < 0) continue;
          const t = v[a] / (v[a] - v[b]);
          sx += corners[a][0] + (corners[b][0] - corners[a][0]) * t;
          sy += corners[a][1] + (corners[b][1] - corners[a][1]) * t;
          sz += corners[a][2] + (corners[b][2] - corners[a][2]) * t;
          count += 1;
        }
        cellVertex[at(i, j, k)] = positions.length / 3;
        positions.push(
          min[0] + (i + sx / count) * cell,
          min[1] + (j + sy / count) * cell,
          min[2] + (k + sz / count) * cell,
        );
      }

  // 부호가 바뀌는 격자 모서리마다, 그 모서리를 둘러싼 네 칸의 정점을 사각형으로 잇는다.
  const indices: number[] = [];
  const axes = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (let axis = 0; axis < 3; axis += 1) {
    const u = axes[(axis + 1) % 3];
    const w = axes[(axis + 2) % 3];
    const step = axes[axis];
    for (let k = 1; k < nz - 1; k += 1)
      for (let j = 1; j < ny - 1; j += 1)
        for (let i = 1; i < nx - 1; i += 1) {
          const a = values[at(i, j, k)];
          const b = values[at(i + step[0], j + step[1], k + step[2])];
          if (a < 0 === b < 0) continue;
          const quad = [
            cellVertex[at(i, j, k)],
            cellVertex[at(i - u[0], j - u[1], k - u[2])],
            cellVertex[at(i - u[0] - w[0], j - u[1] - w[1], k - u[2] - w[2])],
            cellVertex[at(i - w[0], j - w[1], k - w[2])],
          ];
          if (quad.some((index) => index < 0)) continue;
          if (a >= 0) quad.reverse();
          indices.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
        }
  }

  // 법선은 거리장의 기울기로, 색은 표면에 가까운 도형들로 정한다.
  const count = positions.length / 3;
  const normals = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const e = cell * 0.5;
  const color = new Color();
  for (let n = 0; n < count; n += 1) {
    const x = positions[n * 3];
    const y = positions[n * 3 + 1];
    const z = positions[n * 3 + 2];
    const gx = field(compiled, x + e, y, z) - field(compiled, x - e, y, z);
    const gy = field(compiled, x, y + e, z) - field(compiled, x, y - e, z);
    const gz = field(compiled, x, y, z + e) - field(compiled, x, y, z - e);
    const len = length3(gx, gy, gz) || 1;
    normals.set([gx / len, gy / len, gz / len], n * 3);
    colorAt(compiled, x, y, z, cell * 0.8, color);
    colors.set([color.r, color.g, color.b], n * 3);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('normal', new BufferAttribute(normals, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}
