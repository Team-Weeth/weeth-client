import { render } from '@testing-library/react';

import { AlertDialog } from '@/components/ui/alert-dialog';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent } from '@/components/ui/Sheet';
import { useTourStore } from '@/stores/useTourStore';

function openModalCount() {
  return useTourStore.getState().openModals.length;
}

function renderDialog(open: boolean) {
  return render(
    <Dialog open={open}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>일정 생성</DialogTitle>
      </DialogContent>
    </Dialog>,
  );
}

beforeEach(() => {
  useTourStore.setState({ openModals: [] });
});

describe('모달이 열려 있는 동안 페이지 투어 보류', () => {
  it('닫힌 Dialog는 렌더링돼도 보류하지 않는다', () => {
    renderDialog(false);
    expect(openModalCount()).toBe(0);
  });

  it('Dialog가 열리면 보류하고, 닫히면 해제한다', () => {
    const { rerender } = renderDialog(true);
    expect(openModalCount()).toBe(1);

    rerender(
      <Dialog open={false}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>일정 생성</DialogTitle>
        </DialogContent>
      </Dialog>,
    );
    expect(openModalCount()).toBe(0);
  });

  it('언마운트되면 해제한다', () => {
    const { unmount } = renderDialog(true);
    unmount();
    expect(openModalCount()).toBe(0);
  });

  it('AlertDialog가 열려 있으면 보류한다', () => {
    render(<AlertDialog open title="삭제할까요?" description="되돌릴 수 없어요." />);
    expect(openModalCount()).toBe(1);
  });

  it('Sheet가 열려 있으면 보류한다', () => {
    render(
      <Sheet open>
        <SheetContent side="left">메뉴 내용</SheetContent>
      </Sheet>,
    );
    expect(openModalCount()).toBe(1);
  });

  it('여러 모달이 열려 있으면 각각 따로 등록된다', () => {
    render(
      <>
        <AlertDialog open title="삭제할까요?" description="되돌릴 수 없어요." />
        <Sheet open>
          <SheetContent side="left">메뉴 내용</SheetContent>
        </Sheet>
      </>,
    );
    expect(openModalCount()).toBe(2);
  });
});
