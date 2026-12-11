import {
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  Euler,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { clayField } from '@/lib/minigame/clayMesh';
import type { ClayPlane, ClayShape, Vec3 } from '@/lib/minigame/clayMesh';

/**
 * 왁뿌볼 캐릭터(학생·교수님)를 클레이풍 3D 모델로 만들 때 함께 쓰는 부품.
 *
 * Kenney Mini Characters의 뼈대는 팔·다리·몸통·머리가 통째로 한 뼈를 따라 움직이는 강체 구조라,
 * 부위마다 도형을 만들어 해당 뼈에 붙이면 원래 애니메이션(걷기·앉기 등)을 그대로 쓸 수 있다.
 * - 얼굴·몸·옷은 매끈한 도형을 따로 둬 시트처럼 부위 경계가 또렷하게 한다.
 * - 머리카락·수염처럼 결이 있는 덩어리만 녹여 붙인 클레이 표면(`clayMesh.ts`)으로 만든다.
 * 좌표는 Kenney 모델 단위(정면 +z, 팔은 T자로 ±x)로 적고, 마지막에 각 뼈 원점 기준으로 옮긴다.
 * 비율은 시트 정면 기준: 머리가 키의 약 절반이다.
 */

export const WAX_CHARACTER_BONES = [
  'torso',
  'head',
  'arm-left',
  'arm-right',
  'leg-left',
  'leg-right',
] as const;

export type WaxCharacterBone = (typeof WAX_CHARACTER_BONES)[number];

/** 클레이 캐릭터의 모델 단위 키(머리카락 포함). 시트마다 머리 모양이 달라도 몸 크기를 같게 맞추는 기준이다. */
export const WAX_CHARACTER_MODEL_HEIGHT = 0.78;

/** 머리(머리카락 포함) 확대 비율. 목(머리 뼈 원점)을 기준으로 키운다. */
export const HEAD_SCALE = 1.14;

/** 머리카락 폴리곤화 격자 간격(확대 전 모델 단위) */
export const HAIR_CELL = 0.012;

/** 얼굴 타원체. 턱은 y ≈ 0.365, 앞면은 z ≈ 0.15 */
export const FACE = { center: [0, 0.505, 0] as Vec3, radii: [0.163, 0.14, 0.15] as Vec3 };

export function faceZ(x: number, y: number, lift = 0) {
  const [cx, cy, cz] = FACE.center;
  const [rx, ry, rz] = FACE.radii;
  const inside = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
  return cz + rz * Math.sqrt(Math.max(0, inside)) + lift;
}

/** 얼굴 표면 위 점 */
export function onFace(x: number, y: number, lift = 0): Vec3 {
  return [x, y, faceZ(x, y, lift)];
}

/** 손(주먹) 가운데의 몸 중심에서 x 거리. 팔 뼈는 T자 자세로 ±x를 향한다. */
export const WAX_HAND_REACH = 0.245;
/** 팔 뼈 높이(모델 단위). 손도 이 높이에 있다. */
export const WAX_ARM_Y = 0.288;

export const SIDES = [1, -1] as const;

export const UP = new Vector3(0, 1, 0);

export interface Placement {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
}

/** 뼈마다 도형을 모아 정점 색을 넣고 하나의 인덱스 도형으로 합친다(그리기 호출을 뼈당 1회로). */
export class PartBuilder {
  private readonly parts = new Map<WaxCharacterBone, BufferGeometry[]>();

  add(bone: WaxCharacterBone, geometry: BufferGeometry, color: string, place: Placement = {}) {
    const { position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1] } = place;
    geometry.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...position),
        new Quaternion().setFromEuler(new Euler(...rotation)),
        new Vector3(...scale),
      ),
    );
    this.push(bone, colored(geometry, color));
  }

  /** 이미 정점 색이 있는 도형(머리카락) */
  push(bone: WaxCharacterBone, geometry: BufferGeometry) {
    const list = this.parts.get(bone) ?? [];
    list.push(geometry);
    this.parts.set(bone, list);
  }

  ellipsoid(
    bone: WaxCharacterBone,
    center: Vec3,
    radii: Vec3,
    color: string,
    rotation?: Vec3,
    detail = 16,
  ) {
    this.add(bone, new SphereGeometry(1, detail + 8, detail), color, {
      position: center,
      scale: radii,
      rotation,
    });
  }

  /** 두 점을 잇는 캡슐. scale은 캡슐 자체 축(길이 방향 = y) 기준이다. */
  capsule(
    bone: WaxCharacterBone,
    from: Vec3,
    to: Vec3,
    radius: number,
    color: string,
    detail = 14,
  ) {
    const start = new Vector3(...from);
    const end = new Vector3(...to);
    const direction = end.clone().sub(start);
    const geometry = new CapsuleGeometry(radius, direction.length(), 4, detail);
    geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction.normalize()));
    this.add(bone, geometry, color, {
      position: start.add(end).multiplyScalar(0.5).toArray() as Vec3,
    });
  }

  /** y축 회전체. profile은 아래에서 위로 [반지름, y] 목록이다. */
  lathe(bone: WaxCharacterBone, profile: [number, number][], color: string, place: Placement = {}) {
    const geometry = new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)),
      28,
    );
    this.add(bone, geometry, color, place);
  }

  build(origins: Record<WaxCharacterBone, Vector3>) {
    return new Map(
      WAX_CHARACTER_BONES.map((bone) => [bone, this.buildBone(bone, origins)] as const),
    );
  }

  /** 한 뼈의 도형만 만든다. 교수님 표정처럼 머리에만 붙는 조각을 따로 만들 때 쓴다. */
  buildBone(bone: WaxCharacterBone, origins: Record<WaxCharacterBone, Vector3>) {
    const geometry = merge(this.parts.get(bone) ?? []);
    const origin = origins[bone];
    geometry.translate(-origin.x, -origin.y, -origin.z);
    // 시트처럼 머리를 몸보다 크게: 목(머리 뼈 원점)을 기준으로 키운다.
    if (bone === 'head') geometry.scale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE);
    geometry.computeBoundingSphere();
    return geometry;
  }
}

export function colored(geometry: BufferGeometry, color: string) {
  if (geometry.getAttribute('uv')) geometry.deleteAttribute('uv');
  const { r, g, b } = new Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

/** 인덱스 도형 여러 개를 하나로 합친다(position·normal·color). */
export function merge(geometries: BufferGeometry[]) {
  const total = geometries.reduce((sum, g) => sum + g.getAttribute('position').count, 0);
  const merged = new BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const array = new Float32Array(total * 3);
    let offset = 0;
    for (const geometry of geometries) {
      const attribute = geometry.getAttribute(name);
      array.set(attribute.array as Float32Array, offset);
      offset += attribute.count * 3;
    }
    merged.setAttribute(name, new BufferAttribute(array, 3));
  }
  const indices: number[] = [];
  let base = 0;
  for (const geometry of geometries) {
    const index = geometry.index;
    const count = geometry.getAttribute('position').count;
    if (index) for (let i = 0; i < index.count; i += 1) indices.push(index.getX(i) + base);
    else for (let i = 0; i < count; i += 1) indices.push(i + base);
    base += count;
    geometry.dispose();
  }
  merged.setIndex(indices);
  return merged;
}

/** (x, y)에서 머리 앞면의 z. 앞머리가 덮은 곳은 앞머리 표면, 아니면 얼굴 표면이다. */
export type HeadSurface = (x: number, y: number) => number;

/**
 * 얼굴에 그린 선. curve(t)가 그리는 2D 곡선(x, y)을 따라 관을 만들고, 단면마다 얼굴 표면 높이로 옮겨 붙인다.
 * 양 끝은 반구로 닫아 둥글게 하고, 관은 앞뒤로 눌러 표면에서 살짝만 도드라지게 한다.
 */
export function faceStroke(
  curve: (t: number) => [number, number],
  radius: (t: number) => number,
  surface: HeadSurface = faceZ,
) {
  const SEGMENTS = 20;
  const RADIAL = 10;
  const CAP = 4;
  const DEPTH = 0.6;
  const point = (t: number) => new Vector2(...curve(Math.min(1, Math.max(0, t))));
  const rings: { center: Vector2; normal: Vector2; r: number }[] = [];
  const ring = (center: Vector2, tangent: Vector2, r: number) =>
    rings.push({ center, normal: new Vector2(-tangent.y, tangent.x), r });
  const tangentAt = (t: number) =>
    point(t + 0.01)
      .sub(point(t - 0.01))
      .normalize();

  // 시작 끝 반구: 곡선 바깥쪽으로 반지름만큼 내밀며 줄인다.
  const startTangent = tangentAt(0);
  for (let k = CAP; k >= 1; k -= 1) {
    const angle = (k / CAP) * (Math.PI / 2);
    const r = radius(0);
    ring(
      point(0).addScaledVector(startTangent, -r * Math.sin(angle)),
      startTangent,
      r * Math.cos(angle),
    );
  }
  for (let i = 0; i <= SEGMENTS; i += 1) {
    const t = i / SEGMENTS;
    ring(point(t), tangentAt(t), radius(t));
  }
  const endTangent = tangentAt(1);
  for (let k = 1; k <= CAP; k += 1) {
    const angle = (k / CAP) * (Math.PI / 2);
    const r = radius(1);
    ring(
      point(1).addScaledVector(endTangent, r * Math.sin(angle)),
      endTangent,
      r * Math.cos(angle),
    );
  }

  // 단면마다 얼굴에서 띄울 높이. 앞머리 위를 지나는 단면은 앞머리 표면까지 올린다.
  // 정점마다 따로 올리면 앞머리 끝 경계에서 선이 찢어지므로, 단면 단위로 재고 이웃 단면과 부드럽게 잇는다.
  const lifts = rings.map(({ center, normal, r }) =>
    Math.max(
      ...[-1, 0, 1].map((k) => {
        const x = center.x + normal.x * r * k;
        const y = center.y + normal.y * r * k;
        return surface(x, y) - faceZ(x, y);
      }),
    ),
  );
  const raised = lifts.map((_, i) => Math.max(...lifts.slice(Math.max(0, i - 4), i + 5)));
  const smooth = raised.map((_, i) => {
    const window = raised.slice(Math.max(0, i - 3), i + 4);
    return window.reduce((sum, value) => sum + value, 0) / window.length;
  });

  const positions: number[] = [];
  rings.forEach(({ center, normal, r }, i) => {
    for (let j = 0; j < RADIAL; j += 1) {
      const angle = (j / RADIAL) * Math.PI * 2;
      const x = center.x + normal.x * Math.cos(angle) * r;
      const y = center.y + normal.y * Math.cos(angle) * r;
      positions.push(x, y, faceZ(x, y) + smooth[i] - 0.001 + Math.sin(angle) * r * DEPTH);
    }
  });
  const indices: number[] = [];
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < RADIAL; j += 1) {
      const a = i * RADIAL + j;
      const b = i * RADIAL + ((j + 1) % RADIAL);
      const c = a + RADIAL;
      const d = b + RADIAL;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** 얼굴 곡면에 붙인 납작한 원(볼터치) */
export function faceDisc(cx: number, cy: number, radius: number) {
  const geometry = new CircleGeometry(radius, 20);
  geometry.translate(cx, cy, 0);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i += 1) {
    position.setZ(i, faceZ(position.getX(i), position.getY(i), 0.0012));
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** 머리 앞면: 얼굴 앞에서 뒤로 훑어 내려가며 머리카락에 먼저 닿는 z를 찾는다. */
export function headSurface(shapes: ClayShape[]): HeadSurface {
  const hair = clayField(shapes, HAIR_CELL);
  return (x, y) => {
    const skin = faceZ(x, y);
    for (let z = skin + 0.08; z > skin; z -= 0.0015) {
      // 앞머리 표면보다 살짝 앞에 붙여 머리카락에 묻히지 않게 한다.
      if (hair(x, y, z) < 0) return z + 0.004;
    }
    return skin;
  };
}

/** y ≥ base + slope·z 인 영역(앞이 높고 뒤로 갈수록 내려가는 머리선) */
export function above(base: number, slope: number): ClayPlane {
  return { normal: [0, -1, slope], offset: -base };
}

/** z ≤ front 이면서 y ≥ bottom 인 영역(얼굴 앞을 비우고 옆·뒤로 내려오는 머리) */
export function behind(front: number, bottom: number): ClayPlane[] {
  return [
    { normal: [0, 0, 1], offset: front },
    { normal: [0, -1, 0], offset: -bottom },
  ];
}

/** 머리카락 덩어리. 얼굴 앞은 keep 영역으로 비운다. */
export function mass(radii: Vec3, keep: ClayPlane[][], center: Vec3 = [0, 0.57, -0.03]): ClayShape {
  return { kind: 'ellipsoid', center, radii, color: '', keep, keepBlend: 0.02 };
}

/**
 * 이마·볼 위에 얹는 납작한 머리 덩어리(앞머리 한 갈래). 위쪽은 덩어리에 묻히고 아래 끝만 둥글게 드러난다.
 * 얼굴 곡면을 따라 위쪽을 뒤로 눕히고, 옆 덩어리와 살짝만 녹여 붙여 갈래 사이 홈을 남긴다.
 */
export function lobe(
  x: number,
  top: number,
  tip: number,
  width: number,
  depth = 0.036,
  tilt = 0,
): ClayShape {
  const y = (top + tip) / 2;
  const lean = Math.asin(Math.min(1, Math.max(-1, (y - FACE.center[1]) / FACE.radii[1])));
  const side = Math.asin(Math.min(1, Math.max(-1, x / FACE.radii[0])));
  return {
    kind: 'ellipsoid',
    center: onFace(x, y, depth * 0.35),
    radii: [width, (top - tip) / 2, depth],
    rotation: [-lean * 0.85, side * 0.85, tilt],
    color: '',
    blend: 0.005,
  };
}

export function range(from: number, to: number, count: number) {
  return Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
}

/** 정수리를 덮는 둥근 혹. 부스스하거나 곱슬한 머리 결을 낸다. */
export function bump(center: Vec3, radius: number, blend = 0.012): ClayShape {
  return { kind: 'ellipsoid', center, radii: [radius, radius * 0.8, radius], color: '', blend };
}

/** 몸통(상의). 아래로 갈수록 살짝 넓어지는 회전체를 앞뒤로 눌렀다. 앞면 z ≈ 0.09 */
export const BODY = { center: [0, 0, -0.022] as Vec3, depth: 0.82 };

export const BODY_PROFILE: [number, number][] = [
  [0, 0.155],
  [0.122, 0.156],
  [0.142, 0.172],
  [0.146, 0.2],
  [0.14, 0.29],
  [0.124, 0.345],
  [0.092, 0.38],
  [0.04, 0.395],
  [0, 0.398],
];

/** 몸통 앞면(z) */
export function chestZ(y: number, lift = 0) {
  return bodyZ(0, y, 1, lift);
}

/** x 위치의 몸통 앞면(face = 1) 또는 등(face = -1) z. lift만큼 표면 바깥으로 띄운다. */
export function bodyZ(x: number, y: number, face: 1 | -1, lift = 0) {
  const r = bodyRadius(y);
  return BODY.center[2] + face * (Math.sqrt(Math.max(0, r * r - x * x)) * BODY.depth + lift);
}

/** 목 아래에 펼쳐진 삼각 카라 한 장(side 쪽). 가운데에서 살짝 벌어진 V 틈을 두고 맞닿는다. */
export function collarFlap(side: 1 | -1) {
  // 모서리가 둥근 삼각형: 목 가운데(A) → 아래 꼭짓점(B) → 어깨 쪽(C) → 목둘레를 따라 A로(반시계 방향).
  // 윗변은 어깨 꼭대기(목둘레) 바로 아래를 따라가 얼굴 밑에 여백 없이 붙는다.
  // 두 장의 안쪽 변이 아래로 벌어져 가운데에 V 틈이 생긴다.
  const neckline = (x: number) => neckY(x) - 0.009;
  const a = new Vector2(0.002, neckline(0.002));
  const b = new Vector2(0.04, 0.318);
  const c = new Vector2(0.092, neckline(0.092));
  const toward = (from: Vector2, to: Vector2, distance: number) =>
    from.clone().add(to.clone().sub(from).setLength(distance));
  const shape = new Shape();
  shape.moveTo(toward(a, b, 0.004).x, toward(a, b, 0.004).y);
  shape.lineTo(...toward(b, a, 0.014).toArray());
  shape.quadraticCurveTo(b.x, b.y, ...toward(b, c, 0.014).toArray());
  shape.lineTo(...toward(c, b, 0.008).toArray());
  const topStart = new Vector2(0.085, neckline(0.085));
  shape.quadraticCurveTo(c.x, c.y, topStart.x, topStart.y);
  for (let i = 1; i <= 8; i += 1) {
    const x = topStart.x + ((a.x - topStart.x) * i) / 8;
    shape.lineTo(x, neckline(x));
  }
  return bodyCushion(shape.getPoints(8).slice(0, -1), { side, thickness: 0.008 });
}

/**
 * 몸통 표면에 눌러 붙인 납작한 클레이 조각(카라·멜빵 바지 앞판·넥타이 등).
 * outline은 +x 쪽 기준 반시계 방향 윤곽이고, side가 -1이면 좌우로 뒤집는다. back이면 등에 붙인다.
 * 윤곽 안쪽까지 정점을 고르게 깔아 정점마다 몸통 곡면 위로 올린다. 가장자리는 두께가 0으로
 * 둥글게 줄어 클레이를 눌러 붙인 쿠션처럼 보인다. 윤곽 정점만 쓰면 평평한 면이 몸통 곡면 아래로 묻힌다.
 * offset만큼 표면에서 더 띄워 다른 조각 위에 겹칠 수 있다.
 */
export function bodyCushion(
  outline: Vector2[],
  {
    side = 1,
    thickness = 0.008,
    back = false,
    offset = 0,
  }: { side?: 1 | -1; thickness?: number; back?: boolean; offset?: number } = {},
) {
  const RINGS = 6;
  const face = back ? -1 : 1;
  const center = outline
    .reduce((sum, point) => sum.add(point), new Vector2())
    .divideScalar(outline.length);

  const positions: number[] = [];
  const put = (point: Vector2, f: number) => {
    const x = side * point.x;
    // 가운데는 두껍고 가장자리로 갈수록 둥글게 얇아진다.
    const lift = thickness * Math.sqrt(Math.max(0, 1 - f ** 10));
    positions.push(x, point.y, bodyZ(x, point.y, face, 0.0005 + offset + lift));
  };
  put(center, 0);
  for (let ring = 1; ring <= RINGS; ring += 1) {
    const f = ring / RINGS;
    for (const point of outline) put(center.clone().lerp(point, f), f);
  }

  const n = outline.length;
  const at = (ring: number, k: number) => (ring === 0 ? 0 : 1 + (ring - 1) * n + (k % n));
  const indices: number[] = [];
  const triangle = (a: number, b: number, c: number) =>
    // 좌우나 앞뒤로 뒤집은 쪽은 삼각형 방향도 뒤집어 앞면이 바깥을 보게 한다.
    side * face > 0 ? indices.push(a, b, c) : indices.push(a, c, b);
  for (let k = 0; k < n; k += 1) {
    triangle(0, at(1, k), at(1, k + 1));
    for (let ring = 1; ring < RINGS; ring += 1) {
      triangle(at(ring, k), at(ring + 1, k), at(ring + 1, k + 1));
      triangle(at(ring, k), at(ring + 1, k + 1), at(ring, k + 1));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** 몸통 위쪽에서 반지름이 x가 되는 높이(어깨 꼭대기에서 목으로 이어지는 선) */
export function neckY(x: number) {
  let y = 0.3;
  while (y < 0.398 && bodyRadius(y + 0.0005) >= Math.abs(x)) y += 0.0005;
  return y;
}

/** 목 뒤를 돌아 양쪽 카라를 잇는 띠. 카라가 목을 한 바퀴 두른 것처럼 보이게 한다. */
export function addCollarBand(b: PartBuilder, color: string) {
  const radius = 0.072;
  b.add('torso', new TorusGeometry(radius, 0.009, 8, 32), color, {
    position: [0, neckY(radius), BODY.center[2]],
    rotation: [Math.PI / 2, 0, 0],
    scale: [1, BODY.depth, 1],
  });
}

/** 높이 y에서 몸통 회전체의 반지름 */
export function bodyRadius(y: number) {
  for (let i = 1; i < BODY_PROFILE.length; i += 1) {
    const [r0, y0] = BODY_PROFILE[i - 1];
    const [r1, y1] = BODY_PROFILE[i];
    if (y >= y0 && y <= y1) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  }
  return 0;
}

/**
 * 백팩 멜빵: 등의 back 높이에서 시작해 어깨를 넘어 앞의 front 높이까지, x 위치의 몸통 단면을 따라 감는다.
 * 표면에서 lift만큼 띄운 점을 이어 한 줄의 관으로 만든다.
 */
export function strapAround(x: number, back: number, front: number, lift: number) {
  // 어깨 꼭대기: 단면 반지름이 x와 같아지는 높이
  let top = back;
  for (let y = back; y < 0.4; y += 0.001) if (bodyRadius(y) >= Math.abs(x)) top = y;
  const surface = (y: number, face: 1 | -1) => {
    const z = bodyZ(x, y, face);
    // 단면 곡선의 바깥 방향(y, z)으로 띄운다.
    const dz = (bodyZ(x, y + 0.002, face) - bodyZ(x, y - 0.002, face)) / 0.004;
    const length = Math.hypot(1, dz);
    const normalY = (face * -dz) / length;
    const normalZ = face / length;
    // normalY·normalZ는 이미 face 방향을 반영한 바깥 법선이다.
    return new Vector3(x, y + normalY * lift, z + normalZ * lift);
  };
  const points: Vector3[] = [];
  const STEPS = 12;
  for (let i = 0; i <= STEPS; i += 1) points.push(surface(back + ((top - back) * i) / STEPS, -1));
  // 어깨 위는 단면 꼭대기를 지나도록 위로 띄운 점 하나로 잇는다.
  points.push(new Vector3(x, top + lift, BODY.center[2]));
  for (let i = STEPS; i >= 0; i -= 1) points.push(surface(front + ((top - front) * i) / STEPS, 1));
  return points;
}
