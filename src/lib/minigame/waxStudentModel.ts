import { CatmullRomCurve3, CylinderGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { buildClayGeometry } from '@/lib/minigame/clayMesh';
import {
  above,
  addCollarBand,
  behind,
  BODY,
  BODY_PROFILE,
  bodyZ,
  bump,
  chestZ,
  collarFlap,
  FACE,
  faceDisc,
  faceStroke,
  HAIR_CELL,
  headSurface,
  lobe,
  mass,
  onFace,
  PartBuilder,
  range,
  SIDES,
  strapAround,
} from '@/lib/minigame/waxCharacterParts';
import { WAX_STUDENT_FACE, WAX_STUDENT_SKIN } from '@/constants/wax';
import type { ClayShape, Vec3 } from '@/lib/minigame/clayMesh';
import type { HeadSurface, WaxCharacterBone } from '@/lib/minigame/waxCharacterParts';
import type { WaxStudentLook } from '@/constants/wax';

/**
 * 학생 캐릭터 시트(WTH-76)를 클레이풍 3D 모델로 만든다. 공통 부품은 `waxCharacterParts.ts`에 있다.
 * 머리카락은 가닥을 녹여 붙인 한 덩어리로 만들어, 가닥 사이 홈이 있는 클레이 결을 낸다.
 * 비율은 시트 정면 기준: 머리카락이 얼굴보다 넓다.
 */

/** 볼터치 색 */
const BLUSH = '#f4b19b';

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
  origins: Record<WaxCharacterBone, Vector3>,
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
