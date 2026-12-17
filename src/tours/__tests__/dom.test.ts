import { isInsideTourLayer, isTourTooltipOpen } from '@/tours/dom';

function appendElement(className: string) {
  const element = document.createElement('div');
  element.className = className;
  document.body.appendChild(element);
  return element;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('isInsideTourLayer', () => {
  it.each(['react-joyride__overlay', 'react-joyride__floater'])(
    '%s 안의 요소면 true를 반환한다',
    (className) => {
      const layer = appendElement(className);
      const child = document.createElement('button');
      layer.appendChild(child);
      expect(isInsideTourLayer(child)).toBe(true);
    },
  );

  it('투어 포털 안의 요소면 true를 반환한다', () => {
    const portal = document.createElement('div');
    portal.id = 'react-joyride-portal';
    const child = document.createElement('span');
    portal.appendChild(child);
    document.body.appendChild(portal);
    expect(isInsideTourLayer(child)).toBe(true);
  });

  it('투어 레이어 밖의 요소면 false를 반환한다', () => {
    expect(isInsideTourLayer(appendElement('outside'))).toBe(false);
  });

  it('Element가 아니면 false를 반환한다', () => {
    expect(isInsideTourLayer(null)).toBe(false);
  });
});

describe('isTourTooltipOpen', () => {
  it('툴팁이 있으면 true를 반환한다', () => {
    appendElement('react-joyride__floater');
    expect(isTourTooltipOpen()).toBe(true);
  });

  it('툴팁이 없으면 false를 반환한다', () => {
    expect(isTourTooltipOpen()).toBe(false);
  });
});
