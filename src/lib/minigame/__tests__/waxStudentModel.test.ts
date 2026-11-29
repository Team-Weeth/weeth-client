import { Vector3 } from 'three';
import { WAX_STUDENT_LOOKS, waxStudentLookIndex } from '@/constants/wax';
import { WAX_CHARACTER_BONES } from '@/lib/minigame/waxCharacterParts';
import { buildWaxStudentGeometries } from '@/lib/minigame/waxStudentModel';
import type { WaxCharacterBone } from '@/lib/minigame/waxCharacterParts';

/** Kenney Mini Characters 학생 모델의 바인드 자세 뼈 위치 */
function kenneyOrigins(): Record<WaxCharacterBone, Vector3> {
  return {
    torso: new Vector3(0, 0.176, -0.029),
    head: new Vector3(0, 0.343, -0.003),
    'arm-left': new Vector3(0.1, 0.288, -0.018),
    'arm-right': new Vector3(-0.1, 0.288, -0.018),
    'leg-left': new Vector3(0.084, 0.176, -0.029),
    'leg-right': new Vector3(-0.084, 0.176, -0.029),
  };
}

/** 격자 폴리곤화는 jsdom에서 시트당 수 초가 걸리고 CI는 로컬보다 훨씬 느리다. */
const BUILD_TIMEOUT = 120_000;

describe('buildWaxStudentGeometries', () => {
  it.each(WAX_STUDENT_LOOKS.map((look, index) => [index, look] as const))(
    '시트 %i번은 모든 뼈에 정점 색이 있는 도형을 만든다',
    (_, look) => {
      const parts = buildWaxStudentGeometries(look, kenneyOrigins());

      expect([...parts.keys()].sort()).toEqual([...WAX_CHARACTER_BONES].sort());
      for (const geometry of parts.values()) {
        const count = geometry.getAttribute('position').count;
        expect(count).toBeGreaterThan(0);
        expect(geometry.getAttribute('normal').count).toBe(count);
        expect(geometry.getAttribute('color').count).toBe(count);
      }
    },
    BUILD_TIMEOUT,
  );

  it(
    '도형을 뼈 원점 기준으로 옮긴다',
    () => {
      const parts = buildWaxStudentGeometries(WAX_STUDENT_LOOKS[0], kenneyOrigins());
      const leg = parts.get('leg-left')!;
      leg.computeBoundingBox();

      // 발바닥(모델 y=0)은 엉덩이 뼈(y=0.176) 아래에 있어야 한다.
      expect(leg.boundingBox!.min.y).toBeGreaterThan(-0.18);
      expect(leg.boundingBox!.min.y).toBeLessThan(-0.17);
    },
    BUILD_TIMEOUT,
  );
});

describe('waxStudentLookIndex', () => {
  it('같은 플레이어 id에는 항상 같은 시트를 고른다', () => {
    expect(waxStudentLookIndex('player-1')).toBe(waxStudentLookIndex('player-1'));
  });

  it('여러 플레이어에게 시트를 고르게 나눠 준다', () => {
    const picked = new Set(
      Array.from({ length: 200 }, (_, i) => waxStudentLookIndex(`player-${i}`)),
    );

    expect([...picked].sort()).toEqual(WAX_STUDENT_LOOKS.map((_, index) => index));
  });
});
