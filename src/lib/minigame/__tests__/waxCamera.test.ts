import { fitWaxCamera } from '@/lib/minigame/waxCamera';
import type { WaxCameraBounds } from '@/lib/minigame/waxCamera';

/** 복도(z 0~4) 앞에 강의실(z -10~0)이 붙은 건물 안쪽. WaxLocalController의 interior와 같은 모양 */
const BOUNDS: WaxCameraBounds = { minX: -17.2, maxX: 17.2, minZ: -9.7, maxZ: 3.7, maxY: 5.65 };
const PITCH = 0.6;
const DISTANCE = 6.5;

function distanceFrom(target: { x: number; y: number; z: number }, yaw = 0) {
  const camera = fitWaxCamera(target, yaw, PITCH, DISTANCE, BOUNDS);
  return {
    camera,
    distance: Math.hypot(camera.x - target.x, camera.y - target.y, camera.z - target.z),
  };
}

describe('fitWaxCamera', () => {
  it('뒤가 트여 있으면 고른 각과 거리 그대로 둔다', () => {
    const target = { x: 0, y: 1.05, z: -8 };
    const { camera } = distanceFrom(target);

    expect(camera.x).toBeCloseTo(0);
    expect(camera.y).toBeCloseTo(1.05 + DISTANCE * Math.sin(PITCH));
    expect(camera.z).toBeCloseTo(-8 + DISTANCE * Math.cos(PITCH));
  });

  it('카메라 쪽으로 걸어 뒤가 막혀도 거리가 최소까지 줄지 않는다', () => {
    const steps = [1.2, 2, 3, 3.64].map((z) => distanceFrom({ x: 0, y: 1.05, z }).distance);

    // 천장(5.65m)까지 올라간 높이가 최소 거리를 받친다.
    for (const distance of steps) expect(distance).toBeGreaterThanOrEqual(5.65 - 1.05);
  });

  it('카메라는 건물 안쪽 공간을 벗어나지 않는다', () => {
    const { camera } = distanceFrom({ x: 0, y: 1.05, z: 3.64 });

    expect(camera.z).toBeLessThanOrEqual(BOUNDS.maxZ);
    expect(camera.y).toBeLessThanOrEqual(BOUNDS.maxY);
  });

  it('벽에 붙어도 카메라가 캐릭터 바로 위(수직)로 가지 않는다', () => {
    const { camera } = distanceFrom({ x: 0, y: 1.05, z: BOUNDS.maxZ });

    expect(camera.z).toBeGreaterThan(BOUNDS.maxZ);
  });

  it('천장이 낮고 뒤가 막혀도 최소 거리(1.2m)보다 가까워지지 않는다', () => {
    const low = { ...BOUNDS, maxY: 2 };
    const target = { x: 0, y: 1.05, z: BOUNDS.maxZ };
    const camera = fitWaxCamera(target, 0, PITCH, DISTANCE, low);

    expect(Math.hypot(camera.x - target.x, camera.y - target.y, camera.z - target.z)).toBeCloseTo(
      1.2,
    );
  });

  it('천장에 닿으면 고른 각을 유지한 채 거리를 줄인다', () => {
    const target = { x: 0, y: 1.05, z: -8 };
    const camera = fitWaxCamera(target, 0, 1.3, 13, BOUNDS);

    expect(camera.y).toBeCloseTo(BOUNDS.maxY);
    expect(Math.atan2(camera.y - target.y, camera.z - target.z)).toBeCloseTo(1.3);
  });
});
