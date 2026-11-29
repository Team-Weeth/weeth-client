import {
  BufferAttribute,
  BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Euler,
  LatheGeometry,
  Matrix4,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { buildClayGeometry, clayField } from '@/lib/minigame/clayMesh';
import { WAX_STUDENT_FACE, WAX_STUDENT_SKIN } from '@/constants/wax';
import type { ClayPlane, ClayShape, Vec3 } from '@/lib/minigame/clayMesh';
import type { WaxStudentLook } from '@/constants/wax';

/**
 * 학생 캐릭터 시트(WTH-76)를 클레이풍 3D 모델로 만든다.
 *
 * Kenney Mini Characters의 뼈대는 팔·다리·몸통·머리가 통째로 한 뼈를 따라 움직이는 강체 구조라,
 * 부위마다 도형을 만들어 해당 뼈에 붙이면 원래 애니메이션(걷기·앉기 등)을 그대로 쓸 수 있다.
 * - 얼굴·몸·옷은 매끈한 도형을 따로 둬 시트처럼 부위 경계가 또렷하게 한다.
 * - 머리카락만 가닥을 녹여 붙인 한 덩어리(`clayMesh.ts`)로 만들어, 가닥 사이 홈이 있는 클레이 결을 낸다.
 * 좌표는 Kenney 모델 단위(정면 +z, 팔은 T자로 ±x)로 적고, 마지막에 각 뼈 원점 기준으로 옮긴다.
 * 비율은 시트 정면 기준: 머리(머리카락 포함)가 키의 약 절반이고 머리카락이 얼굴보다 넓다.
 */

export const WAX_STUDENT_BONES = [
  'torso',
  'head',
  'arm-left',
  'arm-right',
  'leg-left',
  'leg-right',
] as const;
export type WaxStudentBone = (typeof WAX_STUDENT_BONES)[number];

/** 클레이 캐릭터의 모델 단위 키(머리카락 포함). 시트마다 머리 모양이 달라도 몸 크기를 같게 맞추는 기준이다. */
export const WAX_STUDENT_MODEL_HEIGHT = 0.78;

/** 머리(머리카락 포함) 확대 비율. 목(머리 뼈 원점)을 기준으로 키운다. */
const HEAD_SCALE = 1.14;

/** 머리카락 폴리곤화 격자 간격(확대 전 모델 단위) */
const HAIR_CELL = 0.012;

/** 얼굴 타원체. 턱은 y ≈ 0.365, 앞면은 z ≈ 0.15 */
const FACE = { center: [0, 0.505, 0] as Vec3, radii: [0.163, 0.14, 0.15] as Vec3 };

function faceZ(x: number, y: number, lift = 0) {
  const [cx, cy, cz] = FACE.center;
  const [rx, ry, rz] = FACE.radii;
  const inside = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2;
  return cz + rz * Math.sqrt(Math.max(0, inside)) + lift;
}

/** 얼굴 표면 위 점 */
function onFace(x: number, y: number, lift = 0): Vec3 {
  return [x, y, faceZ(x, y, lift)];
}

const SIDES = [1, -1] as const;
const UP = new Vector3(0, 1, 0);

interface Placement {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
}

/** 뼈마다 도형을 모아 정점 색을 넣고 하나의 인덱스 도형으로 합친다(그리기 호출을 뼈당 1회로). */
class PartBuilder {
  private readonly parts = new Map<WaxStudentBone, BufferGeometry[]>();

  add(bone: WaxStudentBone, geometry: BufferGeometry, color: string, place: Placement = {}) {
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
  push(bone: WaxStudentBone, geometry: BufferGeometry) {
    const list = this.parts.get(bone) ?? [];
    list.push(geometry);
    this.parts.set(bone, list);
  }

  ellipsoid(
    bone: WaxStudentBone,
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
  capsule(bone: WaxStudentBone, from: Vec3, to: Vec3, radius: number, color: string, detail = 14) {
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
  lathe(bone: WaxStudentBone, profile: [number, number][], color: string, place: Placement = {}) {
    const geometry = new LatheGeometry(
      profile.map(([r, y]) => new Vector2(r, y)),
      28,
    );
    this.add(bone, geometry, color, place);
  }

  build(origins: Record<WaxStudentBone, Vector3>) {
    const result = new Map<WaxStudentBone, BufferGeometry>();
    for (const bone of WAX_STUDENT_BONES) {
      const geometry = merge(this.parts.get(bone) ?? []);
      const origin = origins[bone];
      geometry.translate(-origin.x, -origin.y, -origin.z);
      // 시트처럼 머리를 몸보다 크게: 목(머리 뼈 원점)을 기준으로 키운다.
      if (bone === 'head') geometry.scale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE);
      geometry.computeBoundingSphere();
      result.set(bone, geometry);
    }
    return result;
  }
}

function colored(geometry: BufferGeometry, color: string) {
  if (geometry.getAttribute('uv')) geometry.deleteAttribute('uv');
  const { r, g, b } = new Color(color);
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

/** 인덱스 도형 여러 개를 하나로 합친다(position·normal·color). */
function merge(geometries: BufferGeometry[]) {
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

/** 볼터치 색 */
const BLUSH = '#f4b19b';

/** (x, y)에서 머리 앞면의 z. 앞머리가 덮은 곳은 앞머리 표면, 아니면 얼굴 표면이다. */
type HeadSurface = (x: number, y: number) => number;

function face(b: PartBuilder, look: WaxStudentLook, surface: HeadSurface) {
  const skin = WAX_STUDENT_SKIN;
  b.ellipsoid('head', FACE.center, FACE.radii, skin, undefined, 22);
  // 목은 옷깃에 대부분 가려지지만 고개를 돌릴 때 틈이 보이지 않게 채운다.
  b.capsule('head', [0, 0.32, -0.015], [0, 0.4, -0.015], 0.05, skin);
  for (const side of SIDES) {
    // 시트처럼 얼굴 옆으로 둥글게 튀어나온 귀
    b.ellipsoid(
      'head',
      [side * 0.163, 0.455, -0.005],
      [0.03, 0.044, 0.036],
      skin,
      [0, side * 0.5, 0],
      10,
    );
    b.ellipsoid(
      'head',
      [side * 0.172, 0.455, 0.004],
      [0.014, 0.024, 0.016],
      '#eeb596',
      [0, side * 0.5, 0],
      8,
    );
    // 동그란 구슬 눈. 구는 어느 각도에서 봐도 원으로 보인다.
    const eye = onFace(side * 0.052, 0.442, 0.001);
    b.ellipsoid('head', eye, [0.0125, 0.0125, 0.0125], WAX_STUDENT_FACE.eye, undefined, 10);
    if (look.brows) {
      // 앞머리가 눈썹을 덮으면 눈썹이 앞머리 위로 올라오도록 머리 앞면에 붙인다.
      b.add('head', brow(side, surface), look.hair);
    }
    // 눈 바깥 아래의 동그란 볼터치
    b.add('head', faceDisc(side * 0.086, 0.42, 0.016), BLUSH);
  }
  b.ellipsoid('head', onFace(0, 0.425, 0.001), [0.011, 0.009, 0.008], '#f0b99b', undefined, 8);
  b.add('head', smile(0.396), WAX_STUDENT_FACE.mouth);
}

/** 입꼬리 사이 호의 각도. 반원(π)보다 작아야 덜 웃는 얼굴이 된다. */
const SMILE_ARC = 2;
/** 입 너비의 절반 */
const SMILE_HALF_WIDTH = 0.02;

/**
 * 얼굴에 그린 선. curve(t)가 그리는 2D 곡선(x, y)을 따라 관을 만들고, 단면마다 얼굴 표면 높이로 옮겨 붙인다.
 * 양 끝은 반구로 닫아 둥글게 하고, 관은 앞뒤로 눌러 표면에서 살짝만 도드라지게 한다.
 */
function faceStroke(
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

/** 살짝 웃는 입. bottom은 호의 가장 낮은 점 높이다. */
function smile(bottom: number) {
  const radius = SMILE_HALF_WIDTH / Math.sin(SMILE_ARC / 2);
  return faceStroke(
    (t) => {
      const angle = (t - 0.5) * SMILE_ARC;
      return [radius * Math.sin(angle), bottom + radius - radius * Math.cos(angle)];
    },
    () => 0.0042,
  );
}

/** 굵고 뭉툭한 강낭콩 모양 눈썹. 살짝만 굽고, 두께가 거의 고르며 바깥 끝만 조금 가늘다. */
function brow(side: 1 | -1, surface: HeadSurface) {
  return faceStroke(
    (t) => [side * (0.046 + 0.046 * t), 0.49 + 0.004 * Math.sin(Math.PI * t) - 0.003 * t],
    (t) => 0.0125 - 0.0015 * t,
    surface,
  );
}

/** 얼굴 곡면에 붙인 납작한 원(볼터치) */
function faceDisc(cx: number, cy: number, radius: number) {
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
function headSurface(shapes: ClayShape[]): HeadSurface {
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
function above(base: number, slope: number): ClayPlane {
  return { normal: [0, -1, slope], offset: -base };
}

/** z ≤ front 이면서 y ≥ bottom 인 영역(얼굴 앞을 비우고 옆·뒤로 내려오는 머리) */
function behind(front: number, bottom: number): ClayPlane[] {
  return [
    { normal: [0, 0, 1], offset: front },
    { normal: [0, -1, 0], offset: -bottom },
  ];
}

/** 머리카락 덩어리. 얼굴 앞은 keep 영역으로 비운다. */
function mass(radii: Vec3, keep: ClayPlane[][], center: Vec3 = [0, 0.57, -0.03]): ClayShape {
  return { kind: 'ellipsoid', center, radii, color: '', keep, keepBlend: 0.02 };
}

/**
 * 이마·볼 위에 얹는 납작한 머리 덩어리(앞머리 한 갈래). 위쪽은 덩어리에 묻히고 아래 끝만 둥글게 드러난다.
 * 얼굴 곡면을 따라 위쪽을 뒤로 눕히고, 옆 덩어리와 살짝만 녹여 붙여 갈래 사이 홈을 남긴다.
 */
function lobe(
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

function range(from: number, to: number, count: number) {
  return Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
}

/** 정수리를 덮는 둥근 혹. 부스스하거나 곱슬한 머리 결을 낸다. */
function bump(center: Vec3, radius: number, blend = 0.012): ClayShape {
  return { kind: 'ellipsoid', center, radii: [radius, radius * 0.8, radius], color: '', blend };
}

/** 볼 옆으로 내려오는 옆머리 갈래 */
function sideLobes(top: number, tip: number, width: number, depth: number): ClayShape[] {
  return SIDES.map(
    (side): ClayShape => ({
      kind: 'ellipsoid',
      center: [side * 0.15, (top + tip) / 2, 0.055],
      radii: [width, (top - tip) / 2, depth],
      rotation: [0, 0, side * 0.08],
      color: '',
      blend: 0.012,
    }),
  );
}

function hairShapes(look: WaxStudentLook): ClayShape[] {
  const hairline = above(0.5, 0.8);
  switch (look.hairStyle) {
    case 'messy':
      // 부스스한 덩어리 + 끝이 좁은 앞머리 갈래 + 정수리의 둥근 혹
      return [
        mass([0.212, 0.178, 0.2], [[hairline]]),
        ...range(-0.125, 0.125, 6).map((x, i) =>
          lobe(
            x,
            0.62,
            0.474 + (i % 3) * 0.01 + Math.abs(x) * 0.06,
            0.032,
            0.034,
            -x * 1.4 + (i % 2 ? 0.25 : -0.2),
          ),
        ),
        ...SIDES.map((side) => lobe(side * 0.155, 0.6, 0.455, 0.03, 0.03, side * 0.2)),
        bump([0.02, 0.715, 0.04], 0.05),
        bump([-0.08, 0.7, 0.0], 0.05),
        bump([0.09, 0.69, -0.05], 0.05),
        bump([-0.02, 0.7, -0.1], 0.055),
      ];
    case 'wavy':
      // 풍성한 덩어리 + 한쪽으로 넘긴 굵은 앞머리 갈래
      return [
        mass([0.222, 0.18, 0.208], [[hairline]]),
        ...range(-0.13, 0.12, 5).map((x) =>
          lobe(x, 0.64, 0.474 + (x + 0.13) * 0.1, 0.048, 0.04, -0.35),
        ),
        ...SIDES.map((side) => lobe(side * 0.16, 0.6, 0.44, 0.034, 0.034, side * 0.15)),
        bump([-0.03, 0.72, 0.03], 0.065, 0.02),
        bump([0.08, 0.705, -0.04], 0.06, 0.02),
      ];
    case 'bob':
      // 턱선 단발 + 눈썹까지 내려오는 둥근 앞머리 갈래 + 얼굴을 감싸는 옆머리
      return [
        mass([0.222, 0.178, 0.2], [[hairline]]),
        {
          kind: 'ellipsoid',
          center: [0, 0.5, -0.035],
          radii: [0.228, 0.2, 0.206],
          color: '',
          blend: 0.01,
          keep: [behind(0.02, 0.37)],
          keepBlend: 0.035,
        },
        ...range(-0.12, 0.12, 5).map((x) =>
          lobe(x, 0.64, 0.462 + Math.abs(x) * 0.05, 0.05, 0.04, -x * 0.8),
        ),
        // 앞머리 양 끝을 옆머리까지 내려 이어 붙인다.
        ...SIDES.map((side) => lobe(side * 0.145, 0.6, 0.43, 0.038, 0.036, side * 0.15)),
        ...sideLobes(0.53, 0.37, 0.03, 0.03),
      ];
    case 'long':
      // 가운데 가르마에서 양옆으로 넘긴 굵은 앞머리 + 어깨 아래까지 내려오는 긴 머리
      return [
        mass([0.215, 0.178, 0.2], [[hairline]]),
        {
          kind: 'ellipsoid',
          center: [0, 0.43, -0.05],
          radii: [0.225, 0.27, 0.19],
          color: '',
          blend: 0.01,
          keep: [behind(0.0, 0.24)],
          keepBlend: 0.045,
        },
        ...SIDES.flatMap((side) => [
          // 가르마에서 옆머리까지 이마를 넓게 덮는 앞머리
          lobe(side * 0.085, 0.67, 0.458, 0.1, 0.048, side * 0.55),
          lobe(side * 0.135, 0.6, 0.41, 0.055, 0.045, side * 0.2),
          {
            kind: 'ellipsoid' as const,
            center: [side * 0.17, 0.38, 0.015] as Vec3,
            radii: [0.062, 0.17, 0.085] as Vec3,
            rotation: [0, 0, side * 0.08] as Vec3,
            color: '',
            blend: 0.035,
          },
          {
            kind: 'ellipsoid' as const,
            center: [side * 0.145, 0.41, 0.075] as Vec3,
            radii: [0.03, 0.1, 0.035] as Vec3,
            rotation: [0, 0, side * 0.1] as Vec3,
            color: '',
            blend: 0.015,
          },
        ]),
      ];
    case 'bun':
      // 정수리 똥머리 + 둥근 앞머리 갈래 + 볼 옆으로 가늘게 내린 잔머리
      return [
        mass([0.212, 0.18, 0.198], [[hairline]]),
        bump([0, 0.765, -0.04], 0.085, 0.02),
        ...range(-0.12, 0.12, 5).map((x) =>
          lobe(x, 0.64, 0.476 + Math.abs(x) * 0.08, 0.05, 0.04, -x * 0.8),
        ),
        ...SIDES.map(
          (side): ClayShape => ({
            kind: 'lock',
            from: [side * 0.14, 0.53, 0.085],
            to: [side * 0.155, 0.39, 0.088],
            radius: 0.016,
            tip: 0.012,
            color: '',
            blend: 0.012,
          }),
        ),
      ];
  }
}

function hair(b: PartBuilder, shapes: ClayShape[]) {
  b.push('head', buildClayGeometry(shapes, HAIR_CELL));
}

/** 몸통(상의). 아래로 갈수록 살짝 넓어지는 회전체를 앞뒤로 눌렀다. 앞면 z ≈ 0.09 */
const BODY = { center: [0, 0, -0.022] as Vec3, depth: 0.82 };
const BODY_PROFILE: [number, number][] = [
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
function chestZ(y: number, lift = 0) {
  return bodyZ(0, y, 1, lift);
}

/** x 위치의 몸통 앞면(face = 1) 또는 등(face = -1) z. lift만큼 표면 바깥으로 띄운다. */
function bodyZ(x: number, y: number, face: 1 | -1, lift = 0) {
  const r = bodyRadius(y);
  return BODY.center[2] + face * (Math.sqrt(Math.max(0, r * r - x * x)) * BODY.depth + lift);
}

/**
 * 목 아래에 펼쳐진 삼각 카라 한 장(side 쪽). 가운데에서 살짝 벌어진 V 틈을 두고 맞닿는다.
 * 윤곽 안쪽까지 정점을 고르게 깔아 정점마다 가슴 곡면 위로 올린다. 가장자리는 두께가 0으로
 * 둥글게 줄어 클레이를 눌러 붙인 쿠션처럼 보인다. 윤곽 정점만 쓰면 평평한 면이 가슴 곡면 아래로 묻힌다.
 */
function collarFlap(side: 1 | -1) {
  const RINGS = 6;
  const THICKNESS = 0.008;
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
  const outline = shape.getPoints(8).slice(0, -1);
  const center = outline
    .reduce((sum, point) => sum.add(point), new Vector2())
    .divideScalar(outline.length);

  const positions: number[] = [];
  const put = (point: Vector2, f: number) => {
    const x = side * point.x;
    // 가운데는 두껍고 가장자리로 갈수록 둥글게 얇아진다.
    const lift = THICKNESS * Math.sqrt(Math.max(0, 1 - f ** 10));
    positions.push(x, point.y, bodyZ(x, point.y, 1, 0.0005) + lift);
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
    // 좌우로 뒤집은 쪽은 삼각형 방향도 뒤집어 앞면이 바깥을 보게 한다.
    side > 0 ? indices.push(a, b, c) : indices.push(a, c, b);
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
function neckY(x: number) {
  let y = 0.3;
  while (y < 0.398 && bodyRadius(y + 0.0005) >= Math.abs(x)) y += 0.0005;
  return y;
}

/** 목 뒤를 돌아 양쪽 카라를 잇는 띠. 카라가 목을 한 바퀴 두른 것처럼 보이게 한다. */
function addCollarBand(b: PartBuilder, color: string) {
  const radius = 0.072;
  b.add('torso', new TorusGeometry(radius, 0.009, 8, 32), color, {
    position: [0, neckY(radius), BODY.center[2]],
    rotation: [Math.PI / 2, 0, 0],
    scale: [1, BODY.depth, 1],
  });
}

/** 높이 y에서 몸통 회전체의 반지름 */
function bodyRadius(y: number) {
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
function strapAround(x: number, back: number, front: number, lift: number) {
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
    return new Vector3(x, y + normalY * lift * face, z + normalZ * lift);
  };
  const points: Vector3[] = [];
  const STEPS = 12;
  for (let i = 0; i <= STEPS; i += 1) points.push(surface(back + ((top - back) * i) / STEPS, -1));
  // 어깨 위는 단면 꼭대기를 지나도록 위로 띄운 점 하나로 잇는다.
  points.push(new Vector3(x, top + lift, BODY.center[2]));
  for (let i = STEPS; i >= 0; i -= 1) points.push(surface(front + ((top - front) * i) / STEPS, 1));
  return points;
}

function torso(b: PartBuilder, look: WaxStudentLook) {
  const { top } = look;
  const accent = look.accent ?? top;
  b.lathe('torso', BODY_PROFILE, top, { position: BODY.center, scale: [1, 1, BODY.depth] });

  if (look.bottomKind === 'skirt') {
    // 짧은 플레어 스커트
    b.lathe(
      'torso',
      [
        [0, 0.12],
        [0.165, 0.118],
        [0.172, 0.128],
        [0.145, 0.19],
        [0, 0.195],
      ],
      look.bottom,
      { position: BODY.center, scale: [1, 1, 0.85] },
    );
  } else {
    b.ellipsoid('torso', [0, 0.16, -0.022], [0.136, 0.04, 0.11], look.bottom);
  }

  switch (look.topKind) {
    case 'hoodie': {
      // 목 뒤로 두툼하게 말린 후드 + 앞 V 사이 안쪽 옷 + 끈 + 캥거루 주머니
      b.add('torso', new TorusGeometry(0.07, 0.03, 10, 24), top, {
        position: [0, 0.385, -0.035],
        rotation: [Math.PI / 2 + 0.35, 0, 0],
      });
      b.ellipsoid(
        'torso',
        [0, 0.37, chestZ(0.37, -0.012)],
        [0.035, 0.025, 0.012],
        WAX_STUDENT_FACE.sock,
        undefined,
        8,
      );
      for (const side of SIDES) {
        b.capsule(
          'torso',
          [side * 0.022, 0.355, chestZ(0.355, 0.012)],
          [side * 0.024, 0.295, chestZ(0.295, 0.006)],
          0.005,
          top,
          6,
        );
      }
      b.ellipsoid(
        'torso',
        [0, 0.215, chestZ(0.215, -0.006)],
        [0.082, 0.042, 0.016],
        top,
        undefined,
        10,
      );
      break;
    }
    case 'collar': {
      for (const side of SIDES) b.add('torso', collarFlap(side), accent);
      addCollarBand(b, accent);
      break;
    }
    case 'jacket': {
      // 바시티 재킷: 가방색 둥근 카라, 밑단 줄무늬
      const collar = look.bag?.color ?? accent;
      for (const side of SIDES) b.add('torso', collarFlap(side), collar);
      addCollarBand(b, collar);
      for (const [y, color] of [
        [0.172, accent],
        [0.186, top],
        [0.198, accent],
      ] as const) {
        b.add('torso', new TorusGeometry(0.143, 0.006, 6, 36), color, {
          position: [0, y, -0.022],
          rotation: [Math.PI / 2, 0, 0],
          scale: [1, BODY.depth, 1],
        });
      }
      break;
    }
  }

  if (!look.bag) return;
  const bag = look.bag.color;
  if (look.bag.kind === 'backpack') {
    // 등판 + 앞주머니 덮개 + 어깨를 넘어 앞으로 내려오는 멜빵
    b.capsule('torso', [0, 0.22, -0.16], [0, 0.31, -0.16], 0.075, bag, 16);
    b.ellipsoid('torso', [0, 0.235, -0.218], [0.06, 0.042, 0.022], bag, undefined, 10);
    b.ellipsoid('torso', [0, 0.27, -0.226], [0.064, 0.016, 0.014], bag, undefined, 10);
    for (const side of SIDES) {
      // 등판 속에서 시작해 어깨를 넘어 앞 허리까지 끊기지 않게 이어지는 멜빵
      const points = strapAround(side * 0.085, 0.27, 0.235, 0.008);
      const curve = new CatmullRomCurve3(points);
      b.add('torso', new TubeGeometry(curve, 40, 0.013, 8, false), bag);
      // 앞쪽 끝을 둥글게 닫는다.
      b.ellipsoid(
        'torso',
        points[points.length - 1].toArray() as Vec3,
        [0.013, 0.013, 0.013],
        bag,
        undefined,
        8,
      );
    }
  } else {
    // 크로스백: 어깨에서 반대쪽 허리로 가는 끈 + 허리춤 가방
    b.capsule('torso', [0.095, 0.385, -0.02], [0.06, 0.35, chestZ(0.35, 0.008)], 0.011, bag, 8);
    b.capsule(
      'torso',
      [0.06, 0.35, chestZ(0.35, 0.008)],
      [-0.12, 0.2, chestZ(0.2, 0.008)],
      0.011,
      bag,
      8,
    );
    // 등 쪽 끈: 어깨에서 등 표면을 따라 반대쪽 허리로
    const back: Vec3[] = [
      [0.095, 0.385, -0.02],
      [0.07, 0.35, bodyZ(0.07, 0.35, -1, 0.008)],
      [-0.03, 0.27, bodyZ(-0.03, 0.27, -1, 0.008)],
      [-0.12, 0.2, bodyZ(-0.12, 0.2, -1, 0.01)],
    ];
    for (let i = 1; i < back.length; i += 1)
      b.capsule('torso', back[i - 1], back[i], 0.011, bag, 8);
    b.ellipsoid('torso', [-0.15, 0.2, 0.02], [0.038, 0.055, 0.062], bag, undefined, 12);
    b.ellipsoid('torso', [-0.17, 0.215, 0.02], [0.022, 0.03, 0.058], bag, undefined, 10);
  }
}

function arm(b: PartBuilder, look: WaxStudentLook, side: 1 | -1) {
  const bone = side > 0 ? 'arm-left' : 'arm-right';
  const at = (x: number): Vec3 => [side * x, 0.288, -0.018];
  if (look.sleeve === 'short') {
    b.capsule(bone, at(0.1), at(0.165), 0.054, look.top);
    b.capsule(bone, at(0.16), at(0.2), 0.034, WAX_STUDENT_SKIN);
  } else {
    // 시트의 통통한 소매: 어깨에서 손목으로 살짝 부풀었다가 소맷부리에서 모인다.
    b.capsule(bone, at(0.1), at(0.19), 0.054, look.top);
    b.add(bone, new CylinderGeometry(0.044, 0.048, 0.022, 16), look.top, {
      position: at(0.212),
      rotation: [0, 0, Math.PI / 2],
    });
    if (look.topKind === 'jacket' && look.accent) {
      for (const [x, color] of [
        [0.198, look.accent],
        [0.207, look.top],
        [0.216, look.accent],
      ] as const) {
        b.add(bone, new TorusGeometry(0.047, 0.005, 6, 20), color, {
          position: at(x),
          rotation: [0, Math.PI / 2, 0],
        });
      }
    }
  }
  b.ellipsoid(bone, at(0.245), [0.042, 0.044, 0.044], WAX_STUDENT_SKIN, undefined, 12);
}

function leg(b: PartBuilder, look: WaxStudentLook, side: 1 | -1) {
  const bone = side > 0 ? 'leg-left' : 'leg-right';
  const x = side * 0.062;
  if (look.bottomKind === 'skirt') {
    b.capsule(bone, [x, 0.15, -0.02], [x, 0.075, -0.02], 0.036, WAX_STUDENT_SKIN);
    b.add(bone, new CylinderGeometry(0.04, 0.04, 0.03, 14), WAX_STUDENT_FACE.sock, {
      position: [x, 0.075, -0.018],
    });
  } else {
    // 통 넓은 바지
    b.add(bone, new CylinderGeometry(0.054, 0.058, 0.11, 16), look.bottom, {
      position: [x, 0.12, -0.022],
    });
    b.ellipsoid(bone, [x, 0.175, -0.022], [0.054, 0.02, 0.054], look.bottom, undefined, 10);
  }
  // 운동화: 색 갑피 + 두꺼운 흰 밑창 + 흰 앞코
  b.ellipsoid(bone, [x, 0.05, 0.004], [0.056, 0.04, 0.08], look.shoe, undefined, 12);
  b.add(bone, new CylinderGeometry(0.06, 0.06, 0.024, 20), WAX_STUDENT_FACE.sole, {
    position: [x, 0.012, 0.008],
    scale: [1, 1, 1.45],
  });
  b.ellipsoid(bone, [x, 0.03, 0.066], [0.042, 0.026, 0.03], WAX_STUDENT_FACE.sole, undefined, 10);
}

/**
 * 시트 하나를 뼈별 도형으로 만든다. origins는 각 뼈의 모델 공간 원점(바인드 자세)이다.
 * 머리카락 폴리곤화에 시간이 걸리고 같은 시트의 모든 캐릭터가 함께 쓰므로 호출하는 쪽에서 캐시한다.
 */
export function buildWaxStudentGeometries(
  look: WaxStudentLook,
  origins: Record<WaxStudentBone, Vector3>,
) {
  const builder = new PartBuilder();
  const hairs = hairShapes(look).map((shape) => ({ ...shape, color: look.hair }));
  face(builder, look, headSurface(hairs));
  hair(builder, hairs);
  torso(builder, look);
  for (const side of SIDES) {
    arm(builder, look, side);
    leg(builder, look, side);
  }
  return builder.build(origins);
}
