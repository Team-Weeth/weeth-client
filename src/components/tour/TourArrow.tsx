import type { ArrowRenderProps } from 'react-joyride';

// 툴팁 박스 테두리 두께(`border` = 1px)
const BORDER_WIDTH = 1;

type Point = [number, number];

/**
 * 아래를 향하는 화살표 기준 좌표(밑변 y=0이 박스 가장자리, 꼭짓점 y=size)를
 * 실제 배치 방향의 SVG 좌표로 변환
 */
function toSide(side: string, size: number, [x, y]: Point): Point {
  switch (side) {
    case 'bottom':
      return [x, size - y];
    case 'left':
      return [y, x];
    case 'right':
      return [size - y, x];
    default:
      return [x, y];
  }
}

/**
 * react-joyride 기본 화살표는 테두리가 없어 박스 테두리가 밑변을 가로질러 끊겨 보이므로 직접 그림.
 * CSS 테두리와 같은 색이 나오도록 박스색 → 반투명 테두리색 → 테두리 두께만큼 안쪽으로 줄인 박스색 순으로
 * 겹침(선 stroke는 절반이 바깥 오버레이 위에 섞여 박스 테두리와 색이 달라짐).
 * 안쪽 삼각형은 밑변을 박스 테두리 위까지 올려 테두리 선을 덮음
 */
function TourArrow({ base, placement, size }: ArrowRenderProps) {
  const [side] = placement.split('-');
  const isVertical = side === 'left' || side === 'right';
  const toPoints = (points: Point[]) =>
    points.map((point) => toSide(side, size, point).join(',')).join(' ');

  const half = base / 2;
  const edgeLength = Math.hypot(half, size);
  // 빗변을 수직으로 BORDER_WIDTH만큼 안쪽으로 옮겼을 때의 가로 이동량과 꼭짓점 이동량
  const insetX = (BORDER_WIDTH * edgeLength) / size;
  const insetTip = (BORDER_WIDTH * edgeLength) / half;
  const innerBaseX = insetX - (half * BORDER_WIDTH) / size;

  const outer: Point[] = [
    [0, 0],
    [half, size],
    [base, 0],
  ];
  const inner: Point[] = [
    [innerBaseX, -BORDER_WIDTH],
    [half, size - insetTip],
    [base - innerBaseX, -BORDER_WIDTH],
  ];

  return (
    <svg
      width={isVertical ? size : base}
      height={isVertical ? base : size}
      overflow="visible"
      aria-hidden="true"
      className="block"
    >
      <polygon className="fill-container-floating" points={toPoints(outer)} />
      <polygon className="fill-floating-border" points={toPoints(outer)} />
      <polygon className="fill-container-floating" points={toPoints(inner)} />
    </svg>
  );
}

export { TourArrow };
