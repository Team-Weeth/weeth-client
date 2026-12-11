/** 카메라가 머물 수 있는 건물 안쪽 공간(벽·천장에서 조금 띄운 값) */
export interface WaxCameraBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

/**
 * 뒤가 막혔을 때도 남겨 두는 최소 수평 거리. 카메라가 캐릭터 바로 위(수직)에 오면 lookAt의 위쪽 방향이
 * 정해지지 않아 화면이 뒤집힌다.
 */
const MIN_HORIZONTAL = 0.05;

/**
 * 캐릭터와 카메라 사이의 최소 거리(기존 동작과 같다). 천장이 낮고 뒤가 막힌 곳에서도 머리 위에 바짝 붙지 않게,
 * 이보다 가까워지면 같은 방향으로 이 거리까지 물러난다(벽·천장을 조금 넘더라도 가까이 붙는 것보다 낫다).
 */
const MIN_DISTANCE = 1.2;

/**
 * 3인칭 카메라 위치를 정한다. target에서 yaw 방향 뒤쪽, pitch만큼 올려다본 곳에 distance만큼 둔다.
 *
 * 카메라는 건물 밖(외벽·창밖 나무)으로 나가면 캐릭터가 가려져 안쪽에 둔다. 예전에는 뒤쪽 공간이 모자라면
 * 시선 방향 그대로 거리를 줄였는데, 폭 4m인 복도에서 카메라 쪽으로 걸으면 거리가 최소(1.2m)까지 줄어
 * 화면이 점점 확대됐다(WTH-79). 이제는 뒤가 막히면 카메라가 벽을 따라 멈춘 채 그만큼 위로 올라가
 * 캐릭터와의 거리를 지킨다. 천장에 닿을 때만 거리가 줄어든다.
 */
export function fitWaxCamera(
  target: { x: number; y: number; z: number },
  yaw: number,
  pitch: number,
  distance: number,
  bounds: WaxCameraBounds,
) {
  const dirX = Math.sin(yaw);
  const dirZ = Math.cos(yaw);
  const limits = [Number.POSITIVE_INFINITY];
  if (dirX > 1e-4) limits.push((bounds.maxX - target.x) / dirX);
  if (dirX < -1e-4) limits.push((bounds.minX - target.x) / dirX);
  if (dirZ > 1e-4) limits.push((bounds.maxZ - target.z) / dirZ);
  if (dirZ < -1e-4) limits.push((bounds.minZ - target.z) / dirZ);
  const room = Math.max(MIN_HORIZONTAL, Math.min(...limits));
  const headroom = Math.max(0, bounds.maxY - target.y);

  let horizontal = distance * Math.cos(pitch);
  let vertical = distance * Math.sin(pitch);
  // 천장에 닿으면 고른 각을 유지한 채 거리를 줄인다(기존 동작).
  if (vertical > headroom) {
    const scale = headroom / vertical;
    horizontal *= scale;
    vertical = headroom;
  }
  // 뒤가 막히면 벽에서 멈추고, 줄어든 수평 거리만큼 올라가 전체 거리를 지킨다.
  if (horizontal > room) {
    const kept = Math.hypot(horizontal, vertical);
    horizontal = room;
    vertical = Math.min(headroom, Math.sqrt(Math.max(0, kept * kept - room * room)));
  }
  const fitted = Math.hypot(horizontal, vertical);
  if (fitted < MIN_DISTANCE) {
    if (fitted > 1e-6) {
      horizontal *= MIN_DISTANCE / fitted;
      vertical *= MIN_DISTANCE / fitted;
    } else horizontal = MIN_DISTANCE;
  }
  return {
    x: target.x + dirX * horizontal,
    y: target.y + vertical,
    z: target.z + dirZ * horizontal,
  };
}
