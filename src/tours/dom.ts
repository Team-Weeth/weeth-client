// react-joyride가 렌더하는 투어 레이어(오버레이·스포트라이트·툴팁). 런타임 import 없이 DOM으로만 판별
const TOUR_LAYER_SELECTOR =
  '#react-joyride-portal, .react-joyride__overlay, .react-joyride__floater';

/** 이벤트 대상이 투어 레이어 안인지 — 모달의 바깥 클릭 닫기에서 투어 조작을 제외할 때 사용 */
function isInsideTourLayer(target: EventTarget | null) {
  return target instanceof Element && target.closest(TOUR_LAYER_SELECTOR) !== null;
}

/** 투어 툴팁이 화면에 떠 있는지 — 떠 있는 동안 ESC는 투어만 닫도록 모달 닫기를 막을 때 사용 */
function isTourTooltipOpen() {
  return (
    typeof document !== 'undefined' && document.querySelector('.react-joyride__floater') !== null
  );
}

export { isInsideTourLayer, isTourTooltipOpen };
