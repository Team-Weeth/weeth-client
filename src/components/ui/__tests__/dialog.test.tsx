import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

function renderOpenDialog({ withTourTooltip }: { withTourTooltip: boolean }) {
  const onOpenChange = jest.fn();
  render(
    <>
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>세션 생성</DialogTitle>
        </DialogContent>
      </Dialog>
      {withTourTooltip && <div className="react-joyride__floater" data-testid="tour-floater" />}
    </>,
  );
  return onOpenChange;
}

// Radix Dialog가 열려 있는 동안 body에 pointer-events: none을 걸어 기본 검사를 끔
function setupUser() {
  return userEvent.setup({ pointerEventsCheck: 0 });
}

describe('DialogContent — 제품 투어 가드', () => {
  it('투어 툴팁이 떠 있으면 ESC로 모달이 닫히지 않는다', async () => {
    const user = setupUser();
    const onOpenChange = renderOpenDialog({ withTourTooltip: true });

    await user.keyboard('{Escape}');

    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('투어 툴팁이 없으면 ESC로 모달이 닫힌다', async () => {
    const user = setupUser();
    const onOpenChange = renderOpenDialog({ withTourTooltip: false });

    await user.keyboard('{Escape}');

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('투어 레이어를 클릭해도 모달이 닫히지 않는다', async () => {
    const user = setupUser();
    const onOpenChange = renderOpenDialog({ withTourTooltip: true });

    await user.click(screen.getByTestId('tour-floater'));

    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('투어 레이어가 아닌 바깥을 클릭하면 모달이 닫힌다', async () => {
    const user = setupUser();
    const onOpenChange = renderOpenDialog({ withTourTooltip: false });

    await user.click(document.body);

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
