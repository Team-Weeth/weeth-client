import { Vector3 } from 'three';
import { WAX_PROFESSOR_LOOKS, waxProfessorFace, waxProfessorLookIndex } from '@/constants/wax';
import { WAX_CHARACTER_BONES } from '@/lib/minigame/waxCharacterParts';
import { buildWaxProfessorGeometries } from '@/lib/minigame/waxProfessorModel';
import type { WaxCharacterBone } from '@/lib/minigame/waxCharacterParts';
import type { WaxProfessorMode } from '@/types/wax';

/** 격자 폴리곤화는 jsdom에서 시트당 수 초가 걸리고 CI는 로컬보다 훨씬 느리다. */
const BUILD_TIMEOUT = 120_000;

/** Kenney Mini Characters 모델의 바인드 자세 뼈 위치 */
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

describe('buildWaxProfessorGeometries', () => {
  it.each(WAX_PROFESSOR_LOOKS)(
    '%s 교수님은 모든 뼈의 도형과 표정 세 벌을 만든다',
    (look) => {
      const { parts, faces } = buildWaxProfessorGeometries(look, kenneyOrigins());

      expect([...parts.keys()].sort()).toEqual([...WAX_CHARACTER_BONES].sort());
      for (const geometry of [...parts.values(), ...Object.values(faces)]) {
        const count = geometry.getAttribute('position').count;
        expect(count).toBeGreaterThan(0);
        expect(geometry.getAttribute('normal').count).toBe(count);
        expect(geometry.getAttribute('color').count).toBe(count);
      }
      expect(Object.keys(faces).sort()).toEqual(['caught', 'default', 'warning']);
    },
    BUILD_TIMEOUT,
  );

  it(
    '표정은 머리와 같은 기준(목)으로 옮겨 얼굴 앞에 붙는다',
    () => {
      const { parts, faces } = buildWaxProfessorGeometries('suit', kenneyOrigins());
      const head = parts.get('head')!;
      head.computeBoundingBox();
      faces.default.computeBoundingBox();

      // 표정은 머리 앞쪽 범위 안에 있어야 한다.
      expect(faces.default.boundingBox!.max.z).toBeLessThanOrEqual(head.boundingBox!.max.z + 0.02);
      expect(faces.default.boundingBox!.min.z).toBeGreaterThan(0);
    },
    BUILD_TIMEOUT,
  );
});

describe('waxProfessorFace', () => {
  it.each<[WaxProfessorMode, string]>([
    ['writing', 'default'],
    ['turning', 'default'],
    ['returning', 'default'],
    ['watching', 'warning'],
    ['chasing', 'caught'],
    ['whacking', 'caught'],
  ])('%s 상태에서는 %s 표정이다', (mode, face) => {
    expect(waxProfessorFace(mode)).toBe(face);
  });
});

describe('waxProfessorLookIndex', () => {
  it('강의실마다 정해진 교수님 시트를 고른다', () => {
    expect([1, 2, 3].map((room) => WAX_PROFESSOR_LOOKS[waxProfessorLookIndex(room)])).toEqual([
      'glasses',
      'beard',
      'suit',
    ]);
  });

  it('알 수 없는 강의실도 시트 범위 안에서 고른다', () => {
    expect(waxProfessorLookIndex(7)).toBeGreaterThanOrEqual(0);
    expect(waxProfessorLookIndex(7)).toBeLessThan(WAX_PROFESSOR_LOOKS.length);
  });
});
