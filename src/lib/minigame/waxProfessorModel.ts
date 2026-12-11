import {
  CatmullRomCurve3,
  CylinderGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { buildClayGeometry, clayField } from '@/lib/minigame/clayMesh';
import {
  above,
  behind,
  BODY,
  BODY_PROFILE,
  bodyCushion,
  bodyRadius,
  bump,
  chestZ,
  collarFlap,
  FACE,
  faceStroke,
  faceZ,
  HAIR_CELL,
  lobe,
  mass,
  onFace,
  PartBuilder,
  range,
  SIDES,
  strapAround,
  WAX_HAND_REACH,
} from '@/lib/minigame/waxCharacterParts';
import { WAX_STUDENT_SKIN } from '@/constants/wax';
import type { BufferGeometry } from 'three';
import type { ClayShape, Vec3 } from '@/lib/minigame/clayMesh';
import type { WaxCharacterBone } from '@/lib/minigame/waxCharacterParts';
import type { WaxProfessorFace, WaxProfessorLook } from '@/constants/wax';

/**
 * 교수님 캐릭터 시트(WTH-77)를 클레이풍 3D 모델로 만든다. 공통 부품은 `waxCharacterParts.ts`에 있다.
 * 시트마다 기본·주의·걸림 세 표정이 있어, 표정(눈·눈썹·입)만 머리 뼈에 붙는 조각 세 벌로 따로 만들고
 * 게임 상태에 따라 하나만 보인다. 나머지(머리·수염·몸·옷)는 학생처럼 뼈마다 하나로 합친다.
 */

/** 입 선 굵기(반지름) */
const MOUTH_RADIUS = 0.0058;

/** 눈·눈썹·입 선 색. 시트의 짙은 회갈색이다. */
const LINE = '#2f2a2d';
const SKIN = WAX_STUDENT_SKIN;

type Expression = (b: PartBuilder) => void;

interface ProfessorDesign {
  /** 머리카락·수염처럼 녹여 붙이는 덩어리와 그 색 */
  clay: { shapes: ClayShape[]; color: string }[];
  /** 얼굴 아래 몸·팔·다리·소품 */
  body: (b: PartBuilder) => void;
  /** 머리카락 위 장식처럼 덩어리 모양을 알아야 붙일 수 있는 조각 */
  details?: (b: PartBuilder, front: (x: number, y: number) => number) => void;
  faces: Record<WaxProfessorFace, Expression>;
}

/** 얼굴·목·귀. 시트의 교수님들은 코가 없다. 표정은 따로 붙인다. */
function headBase(b: PartBuilder, smoothFace = true) {
  if (smoothFace) b.ellipsoid('head', FACE.center, FACE.radii, SKIN, undefined, 22);
  b.capsule('head', [0, 0.32, -0.015], [0, 0.4, -0.015], 0.05, SKIN);
  for (const side of SIDES) {
    b.ellipsoid(
      'head',
      [side * 0.163, 0.455, -0.005],
      [0.03, 0.044, 0.036],
      SKIN,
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
  }
}

/** 동그란 점 눈 */
function dotEyes(b: PartBuilder, y = 0.455, x = 0.055, radius = 0.0135) {
  for (const side of SIDES) {
    b.ellipsoid('head', onFace(side * x, y, 0.001), [radius, radius, radius], LINE, undefined, 10);
  }
}

/** 웃느라 감은 눈(◠) */
function happyEyes(b: PartBuilder, y = 0.452, x = 0.055) {
  for (const side of SIDES) {
    b.add(
      'head',
      faceStroke(
        (t) => {
          const angle = Math.PI * (1 - t);
          return [side * x + Math.cos(angle) * 0.019, y + Math.sin(angle) * 0.014];
        },
        () => 0.0066,
      ),
      LINE,
    );
  }
}

/** 화난 눈썹·눈(＼／): 안쪽 끝이 낮다. */
function angryLines(b: PartBuilder, y: number, radius: number) {
  for (const side of SIDES) {
    b.add(
      'head',
      faceStroke(
        (t) => [side * (0.03 + 0.05 * t), y + 0.018 * t],
        () => radius,
      ),
      LINE,
    );
  }
}

/** 호 모양 입. smile이면 아래로 휘고(‿), 아니면 위로 휜다(⌒). */
function arcMouth(b: PartBuilder, y: number, halfWidth: number, arc: number, smile: boolean) {
  const radius = halfWidth / Math.sin(arc / 2);
  const sign = smile ? 1 : -1;
  b.add(
    'head',
    faceStroke(
      (t) => {
        const angle = (t - 0.5) * arc;
        return [radius * Math.sin(angle), y + sign * (radius - radius * Math.cos(angle))];
      },
      () => MOUTH_RADIUS,
    ),
    LINE,
  );
}

/** 일자 입 */
function flatMouth(b: PartBuilder, y: number, halfWidth: number) {
  b.add(
    'head',
    faceStroke(
      (t) => [halfWidth * (2 * t - 1), y],
      () => MOUTH_RADIUS,
    ),
    LINE,
  );
}

/** ∧ 모양 입 */
function peakMouth(b: PartBuilder, y: number) {
  for (const side of SIDES) {
    b.add(
      'head',
      faceStroke(
        (t) => [side * 0.017 * t, y + 0.014 * (1 - t)],
        () => MOUTH_RADIUS,
      ),
      LINE,
    );
  }
}

/** 몸통(상의)과 허리 아래 */
function trunk(b: PartBuilder, top: string, bottom: string) {
  b.lathe('torso', BODY_PROFILE, top, { position: BODY.center, scale: [1, 1, BODY.depth] });
  b.ellipsoid('torso', [0, 0.16, -0.022], [0.136, 0.04, 0.11], bottom);
}

interface ArmStyle {
  sleeve: string;
  short?: boolean;
  hand?: string;
  /** 소맷부리 색(정장의 흰 셔츠 소매 등) */
  cuff?: string;
}

function arms(b: PartBuilder, { sleeve, short, hand = SKIN, cuff }: ArmStyle) {
  for (const side of SIDES) {
    const bone = side > 0 ? 'arm-left' : 'arm-right';
    const at = (x: number): Vec3 => [side * x, 0.288, -0.018];
    if (short) {
      b.capsule(bone, at(0.1), at(0.165), 0.054, sleeve);
      b.capsule(bone, at(0.16), at(0.2), 0.034, SKIN);
    } else {
      b.capsule(bone, at(0.1), at(0.19), 0.054, sleeve);
      b.add(bone, new CylinderGeometry(0.044, 0.048, 0.022, 16), cuff ?? sleeve, {
        position: at(0.212),
        rotation: [0, 0, Math.PI / 2],
      });
    }
    b.ellipsoid(bone, at(WAX_HAND_REACH), [0.044, 0.046, 0.046], hand, undefined, 12);
  }
}

interface LegStyle {
  pants: string;
  shoe: string;
  sole: string;
  /** 바짓단을 접어 올린 색 */
  cuff?: string;
  /** 앞코까지 한 덩어리인 둥근 구두 */
  round?: boolean;
}

function legs(b: PartBuilder, { pants, shoe, sole, cuff, round }: LegStyle) {
  for (const side of SIDES) {
    const bone = side > 0 ? 'leg-left' : 'leg-right';
    const x = side * 0.062;
    b.add(bone, new CylinderGeometry(0.054, 0.058, 0.11, 16), pants, {
      position: [x, 0.12, -0.022],
    });
    b.ellipsoid(bone, [x, 0.175, -0.022], [0.054, 0.02, 0.054], pants, undefined, 10);
    if (cuff) {
      b.add(bone, new TorusGeometry(0.056, 0.012, 8, 20), cuff, {
        position: [x, 0.072, -0.022],
        rotation: [Math.PI / 2, 0, 0],
      });
    }
    if (round) {
      b.ellipsoid(bone, [x, 0.038, 0.008], [0.062, 0.042, 0.085], shoe, undefined, 12);
      continue;
    }
    b.ellipsoid(bone, [x, 0.05, 0.004], [0.056, 0.04, 0.08], shoe, undefined, 12);
    b.add(bone, new CylinderGeometry(0.06, 0.06, 0.024, 20), sole, {
      position: [x, 0.012, 0.008],
      scale: [1, 1, 1.45],
    });
  }
}

/** 수염 교수님: 대머리, 코·콧수염·입을 덮는 구름 모양 큰 수염, 산호색 티셔츠, 접어 올린 청바지 */
const BEARD = '#d97f56';
const BEARD_DESIGN: ProfessorDesign = {
  clay: [
    {
      color: BEARD,
      shapes: [
        { kind: 'ellipsoid', center: [0, 0.388, 0.07], radii: [0.172, 0.072, 0.098], color: '' },
        // 아래 가장자리를 구름처럼 둥글게 뭉친 덩어리
        ...range(-0.11, 0.11, 3).map((x) =>
          bump([x, 0.335 + Math.abs(x) * 0.12, 0.085], 0.058, 0.035),
        ),
        ...SIDES.map(
          (side): ClayShape => ({
            kind: 'ellipsoid',
            center: [side * 0.148, 0.415, 0.04],
            radii: [0.045, 0.055, 0.07],
            color: '',
            blend: 0.02,
          }),
        ),
        // 콧수염 두 갈래
        ...SIDES.map(
          (side): ClayShape => ({
            kind: 'ellipsoid',
            center: onFace(side * 0.036, 0.432, 0.018),
            radii: [0.05, 0.028, 0.03],
            rotation: [0, 0, side * -0.2],
            color: '',
            blend: 0.012,
          }),
        ),
      ],
    },
  ],
  details: (b, front) => {
    // 콧수염 아래 벌린 입
    b.ellipsoid(
      'head',
      [0, 0.41, front(0, 0.41) - 0.008],
      [0.02, 0.011, 0.009],
      '#3b3436',
      undefined,
      10,
    );
  },
  body: (b) => {
    trunk(b, '#f58b6e', '#8597dc');
    arms(b, { sleeve: '#f58b6e', short: true });
    legs(b, { pants: '#8597dc', cuff: '#9eaee8', shoe: '#efcaa4', sole: '#f6e0c8' });
  },
  faces: {
    default: (b) => happyEyes(b, 0.468, 0.058),
    warning: (b) => dotEyes(b, 0.47, 0.058),
    caught: (b) => angryLines(b, 0.462, 0.0062),
  },
};

/** 안경 교수님: M자 앞머리, 흰 팔각 안경, 흰 셔츠에 멜빵 바지, 검은 장갑 */
const GLASSES_HAIR = '#b86f4e';
const OVERALLS = '#f4e7ad';
const GLASSES_FRAME = '#8a80c9';
/** 안경다리(측면에서 보이는 진한 남색) */
const GLASSES_TEMPLE = '#4a4769';
/** 멜빵 바지 허리선 높이(모델 단위) */
const OVERALLS_TOP = 0.25;
/** 렌즈 반지름과, 얼굴 곡면을 따라 바깥쪽으로 돌린 각도 */
const LENS_RADIUS = 0.046;
const LENS_TURN = 0.3;

/**
 * 안경다리 경로: 렌즈 바깥 끝에서 얼굴 단면(높이 y) 둘레를 따라 귀 앞까지.
 * 얼굴 표면에서 띄워 머리 속에 묻히지 않게 한다.
 */
function templePath(side: 1 | -1, y: number) {
  const [cx, cy, cz] = FACE.center;
  const [rx, ry, rz] = FACE.radii;
  const k = Math.sqrt(1 - ((y - cy) / ry) ** 2);
  const LIFT = 0.008;
  const points: Vector3[] = [];
  // 각도 0은 정면, π/2는 옆(귀). 렌즈 바깥 가장자리 바로 뒤(x ≈ 0.125)에서 시작한다.
  const start = Math.asin(Math.min(1, 0.125 / (rx * k)));
  for (let i = 0; i <= 8; i += 1) {
    const angle = start + ((Math.PI / 2 + 0.05 - start) * i) / 8;
    points.push(
      new Vector3(
        cx + side * (rx * k + LIFT) * Math.sin(angle),
        y,
        cz + (rz * k + LIFT) * Math.cos(angle),
      ),
    );
  }
  return points;
}
const GLASSES_DESIGN: ProfessorDesign = {
  clay: [
    {
      color: GLASSES_HAIR,
      shapes: [
        mass([0.215, 0.172, 0.2], [[above(0.49, 0.85)]]),
        // 이마를 덮으며 아래로 둥글게 내려오는 앞머리. 아래 끝은 안경 바로 위다.
        {
          kind: 'ellipsoid',
          center: [0, 0.585, 0.07],
          radii: [0.19, 0.095, 0.1],
          color: '',
          blend: 0.02,
        },
        ...SIDES.map((side) => lobe(side * 0.15, 0.6, 0.5, 0.032, 0.03, side * 0.2)),
      ],
    },
  ],
  details: (b, front) => {
    // 앞머리의 M자 웨이브
    const points = [
      [-0.05, 0.62],
      [-0.034, 0.652],
      [-0.012, 0.642],
      [0, 0.628],
      [0.012, 0.642],
      [0.034, 0.652],
      [0.05, 0.62],
    ].map(([x, y]) => new Vector3(x, y, front(x, y) + 0.002));
    b.add('head', new TubeGeometry(new CatmullRomCurve3(points), 32, 0.0085, 8, false), '#7e4532');
    for (const end of [points[0], points[points.length - 1]]) {
      b.ellipsoid('head', end.toArray() as Vec3, [0.0085, 0.0085, 0.0085], '#7e4532', undefined, 8);
    }
    // 흰 팔각 렌즈 두 알과 보라 안경테. 렌즈는 두께가 있어 얼굴 앞으로 도드라지고,
    // 안경다리는 머리 옆 표면을 따라 귀까지 이어져 측면에서도 보인다.
    const LENS_Y = 0.464;
    for (const side of SIDES) {
      const x = side * 0.06;
      // 팔각 윗변을 수평으로 맞춘 뒤 앞을 보게 세우고, 얼굴 곡면을 따라 바깥쪽으로 살짝 돌린다.
      const lens = new CylinderGeometry(LENS_RADIUS, LENS_RADIUS, 0.024, 8)
        .rotateY(Math.PI / 8)
        .rotateX(Math.PI / 2)
        .rotateY(side * LENS_TURN);
      const center = new Vector3(x, LENS_Y, faceZ(x, LENS_Y) + 0.02);
      b.add('head', lens, '#f7f7f9', { position: center.toArray() as Vec3 });
      // 렌즈 바깥 가장자리(뒤로 돌아간 쪽). 안경다리가 여기서 시작해야 렌즈와 이어진다.
      const edge = center
        .clone()
        .add(
          new Vector3(
            side * LENS_RADIUS * Math.cos(LENS_TURN),
            0,
            -LENS_RADIUS * Math.sin(LENS_TURN),
          ),
        );
      const temple = [edge, ...templePath(side, LENS_Y)];
      b.add(
        'head',
        new TubeGeometry(new CatmullRomCurve3(temple), 24, 0.0065, 8, false),
        GLASSES_TEMPLE,
      );
      // 렌즈 옆 경첩은 보라색
      b.ellipsoid(
        'head',
        temple[0].toArray() as Vec3,
        [0.009, 0.0085, 0.0085],
        GLASSES_FRAME,
        undefined,
        8,
      );
    }
    b.capsule(
      'head',
      [-0.016, LENS_Y, faceZ(0, LENS_Y) + 0.02],
      [0.016, LENS_Y, faceZ(0, LENS_Y) + 0.02],
      0.0065,
      GLASSES_FRAME,
      8,
    );
  },
  body: (b) => {
    trunk(b, '#f7f6f2', OVERALLS);
    for (const side of SIDES) b.add('torso', collarFlap(side), '#ffffff');
    // 멜빵 바지: 허리 아래를 덮는 바지 + 어깨를 넘어 바지 허리선까지 곧게 내려오는 멜빵 두 줄(앞판 없음)
    b.lathe(
      'torso',
      BODY_PROFILE.filter(([, y]) => y <= OVERALLS_TOP)
        .concat([[bodyRadius(OVERALLS_TOP), OVERALLS_TOP]])
        .map(([r, y]) => [r * 1.03, y] as [number, number])
        .concat([[0, OVERALLS_TOP]]),
      OVERALLS,
      { position: BODY.center, scale: [1, 1, BODY.depth] },
    );
    for (const side of SIDES) {
      const points = strapAround(side * 0.07, OVERALLS_TOP - 0.01, OVERALLS_TOP - 0.01, 0.006);
      b.add('torso', new TubeGeometry(new CatmullRomCurve3(points), 40, 0.013, 8, false), OVERALLS);
      // 관 양끝이 비어 보이지 않게 둥글게 닫는다.
      for (const end of [points[0], points[points.length - 1]]) {
        b.ellipsoid('torso', end.toArray() as Vec3, [0.013, 0.013, 0.013], OVERALLS, undefined, 8);
      }
    }
    arms(b, { sleeve: '#f7f6f2', hand: '#3d3b42' });
    legs(b, { pants: OVERALLS, shoe: '#3d3b42', sole: '#7d70d1' });
  },
  faces: {
    default: (b) => arcMouth(b, 0.392, 0.022, 2, true),
    warning: (b) => flatMouth(b, 0.398, 0.014),
    caught: (b) => peakMouth(b, 0.392),
  },
};

/** 정장 교수님: 생강색 바가지 머리, 검은 정장, 흰 셔츠 카라와 소매, 주황 넥타이 */
const SUIT = '#4b4752';
const SUIT_DESIGN: ProfessorDesign = {
  clay: [
    {
      color: '#f0a466',
      shapes: [
        mass([0.212, 0.18, 0.2], [[above(0.5, 0.6)], behind(0.0, 0.43)]),
        // 이마를 일자로 덮는 뭉툭한 앞머리
        {
          kind: 'ellipsoid',
          center: [0, 0.59, 0.06],
          radii: [0.198, 0.09, 0.11],
          color: '',
          blend: 0.012,
          keep: [[{ normal: [0, -1, 0], offset: -0.5 }]],
          keepBlend: 0.008,
        },
      ],
    },
  ],
  body: (b) => {
    trunk(b, SUIT, SUIT);
    for (const side of SIDES) b.add('torso', collarFlap(side), '#ffffff');
    // 넥타이 매듭과 넓어졌다 뾰족해지는 넥타이
    b.ellipsoid(
      'torso',
      [0, 0.36, chestZ(0.36, 0.008)],
      [0.014, 0.012, 0.01],
      '#ff5b1f',
      undefined,
      10,
    );
    b.add(
      'torso',
      bodyCushion(
        [
          new Vector2(-0.008, 0.352),
          new Vector2(-0.018, 0.29),
          new Vector2(0, 0.262),
          new Vector2(0.018, 0.29),
          new Vector2(0.008, 0.352),
        ],
        { thickness: 0.005, offset: 0.003 },
      ),
      '#ff5b1f',
    );
    // 단추 두 개
    for (const y of [0.25, 0.215]) {
      b.ellipsoid(
        'torso',
        [0, y, chestZ(y, 0.002)],
        [0.008, 0.008, 0.005],
        '#38343d',
        undefined,
        8,
      );
    }
    arms(b, { sleeve: SUIT, cuff: '#ffffff' });
    legs(b, { pants: SUIT, shoe: '#38343d', sole: '#38343d', round: true });
  },
  faces: {
    default: (b) => {
      happyEyes(b, 0.458, 0.055);
      arcMouth(b, 0.398, 0.03, 2.2, true);
    },
    warning: (b) => {
      dotEyes(b, 0.458, 0.055, 0.0145);
      flatMouth(b, 0.405, 0.017);
    },
    caught: (b) => {
      dotEyes(b, 0.455, 0.055, 0.0125);
      angryLines(b, 0.474, 0.0058);
      arcMouth(b, 0.402, 0.017, 2, false);
    },
  },
};

const DESIGNS: Record<WaxProfessorLook, ProfessorDesign> = {
  beard: BEARD_DESIGN,
  glasses: GLASSES_DESIGN,
  suit: SUIT_DESIGN,
};

/** 머리 앞에서 뒤로 훑어 덩어리(머리카락·수염)에 처음 닿는 z. 없으면 얼굴 표면이다. */
function frontOf(shapes: ClayShape[]) {
  const field = clayField(shapes, HAIR_CELL);
  return (x: number, y: number) => {
    for (let z = 0.32; z > faceZ(x, y); z -= 0.0015) if (field(x, y, z) < 0) return z;
    return faceZ(x, y);
  };
}

/**
 * 교수님 한 명을 뼈별 도형과 표정 세 벌로 만든다. origins는 각 뼈의 모델 공간 원점(바인드 자세)이다.
 * 표정은 머리 뼈에 붙이는 조각이라 머리와 같은 변환(뼈 원점 이동·머리 확대)을 거친다.
 */
export function buildWaxProfessorGeometries(
  look: WaxProfessorLook,
  origins: Record<WaxCharacterBone, Vector3>,
) {
  const design = DESIGNS[look];
  const builder = new PartBuilder();
  // 대머리는 얼굴까지 녹여 붙인 덩어리로 만들므로 매끈한 얼굴을 겹치지 않는다(겹치면 깜빡인다).
  headBase(builder, look !== 'beard');
  // 머리카락이 없으면 작은 얼굴만 남으므로, 시트처럼 위가 넓은 달걀형 민머리를 얹는다.
  // 얼굴과 따로 겹치면 이마에 들쭉날쭉한 경계선이 보여, 얼굴과 녹여 붙인 한 덩어리로 만든다.
  if (look === 'beard') {
    builder.push(
      'head',
      buildClayGeometry(
        [
          { kind: 'ellipsoid', center: FACE.center, radii: FACE.radii, color: SKIN },
          {
            kind: 'ellipsoid',
            center: [0, 0.56, -0.03],
            radii: [0.19, 0.19, 0.178],
            color: SKIN,
            blend: 0.02,
          },
        ],
        HAIR_CELL,
      ),
    );
  }
  for (const { shapes, color } of design.clay) {
    const colored = shapes.map((shape) => ({ ...shape, color }));
    builder.push('head', buildClayGeometry(colored, HAIR_CELL));
    design.details?.(builder, frontOf(colored));
  }
  design.body(builder);
  const parts = builder.build(origins);

  const faces = Object.fromEntries(
    (Object.keys(design.faces) as WaxProfessorFace[]).map((face) => {
      const expression = new PartBuilder();
      design.faces[face](expression);
      return [face, expression.buildBone('head', origins)];
    }),
  ) as Record<WaxProfessorFace, BufferGeometry>;
  return { parts, faces };
}
