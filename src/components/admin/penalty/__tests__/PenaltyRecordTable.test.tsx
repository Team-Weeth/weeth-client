import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PenaltyRecordTable } from '@/components/admin/penalty';
import type { PenaltyRecord } from '@/types/admin/penalty';

function createRecord(overrides: Partial<PenaltyRecord> = {}): PenaltyRecord {
  return {
    id: 1,
    type: 'PENALTY',

    reason: '정기 모임 무단 결석',
    createdAt: '2026-07-18',
    ...overrides,
  };
}

function renderTable({
  records,
  onUpdate = jest.fn(),
  onDelete = jest.fn(),
}: {
  records: PenaltyRecord[];
  onUpdate?: jest.Mock;
  onDelete?: jest.Mock;
}) {
  render(<PenaltyRecordTable records={records} onUpdate={onUpdate} onDelete={onDelete} />);

  return { onUpdate, onDelete };
}

describe('PenaltyRecordTable', () => {
  it.each(['PENALTY', 'WARNING'] as const)('수정 중에도 %s 분류 태그를 유지한다', async (type) => {
    const user = userEvent.setup();
    renderTable({ records: [createRecord({ type })] });

    await user.click(screen.getByRole('button', { name: '수정' }));

    expect(screen.getByText(type === 'WARNING' ? '경고' : '페널티')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '저장' })).toBeInTheDocument();
  });

  it('내역이 없으면 안내 문구를 보여준다', () => {
    renderTable({ records: [] });

    expect(screen.getByText('등록된 페널티 내역이 없습니다.')).toBeInTheDocument();
  });

  it('수정을 누르면 해당 행이 현재 값을 담은 입력으로 바뀐다', async () => {
    const user = userEvent.setup();
    renderTable({ records: [createRecord()] });

    await user.click(screen.getByRole('button', { name: '수정' }));

    expect(screen.getByLabelText('페널티 사유')).toHaveValue('정기 모임 무단 결석');
    expect(screen.getByLabelText('페널티 사유')).toHaveFocus();
    expect(screen.queryByLabelText('페널티 점수')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '삭제' })).not.toBeInTheDocument();
  });

  it('값을 바꾸고 저장하면 수정된 값을 전달한다', async () => {
    const user = userEvent.setup();
    const record = createRecord();
    const { onUpdate } = renderTable({ records: [record] });

    await user.click(screen.getByRole('button', { name: '수정' }));
    await user.clear(screen.getByLabelText('페널티 사유'));
    await user.type(screen.getByLabelText('페널티 사유'), '스터디 과제 미제출');
    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(onUpdate).toHaveBeenCalledWith(
      record,
      { reason: '스터디 과제 미제출' },
      expect.any(Function),
    );
  });

  it('저장에 성공한 뒤에만 편집을 끝내 실패해도 입력한 사유가 남는다', async () => {
    const user = userEvent.setup();
    const { onUpdate } = renderTable({ records: [createRecord()] });

    await user.click(screen.getByRole('button', { name: '수정' }));
    await user.type(screen.getByLabelText('페널티 사유'), ' 추가');
    await user.click(screen.getByRole('button', { name: '저장' }));

    expect(screen.getByLabelText('페널티 사유')).toHaveValue('정기 모임 무단 결석 추가');

    act(() => onUpdate.mock.calls[0][2]());

    expect(screen.queryByLabelText('페널티 사유')).not.toBeInTheDocument();
  });

  it.each([
    ['다른 행', 1, '회비 납부 지연 입력 중'],
    ['같은 행', 0, '정기 모임 무단 결석 입력 중'],
  ])(
    '저장 중 취소하고 %s을 편집하면, 앞선 저장이 끝나도 입력을 유지한다',
    async (_, index, expected) => {
      const user = userEvent.setup();
      const { onUpdate } = renderTable({
        records: [createRecord(), createRecord({ id: 2, reason: '회비 납부 지연' })],
      });

      await user.click(screen.getAllByRole('button', { name: '수정' })[0]);
      await user.type(screen.getByLabelText('페널티 사유'), ' 추가');
      await user.click(screen.getByRole('button', { name: '저장' }));
      await user.click(screen.getByRole('button', { name: '취소' }));
      await user.click(screen.getAllByRole('button', { name: '수정' })[index]);
      await user.type(screen.getByLabelText('페널티 사유'), ' 입력 중');

      act(() => onUpdate.mock.calls[0][2]());

      expect(screen.getByLabelText('페널티 사유')).toHaveValue(expected);
    },
  );

  it('저장 중에는 사유를 바꿀 수 없다', async () => {
    const user = userEvent.setup();
    const records = [createRecord()];
    const { rerender } = render(<PenaltyRecordTable records={records} />);
    await user.click(screen.getByRole('button', { name: '수정' }));
    rerender(<PenaltyRecordTable records={records} isUpdating />);

    await user.type(screen.getByLabelText('페널티 사유'), ' 추가');

    expect(screen.getByLabelText('페널티 사유')).toHaveValue('정기 모임 무단 결석');
  });

  it('조회가 끝나기 전에는 목록에 기록이 없어도 편집을 유지하고, 끝난 뒤에도 없으면 종료한다', async () => {
    const user = userEvent.setup();
    const record = createRecord();
    const { rerender } = render(<PenaltyRecordTable records={[record]} />);
    await user.click(screen.getByRole('button', { name: '수정' }));

    rerender(<PenaltyRecordTable records={[]} />);
    rerender(<PenaltyRecordTable records={[record]} />);
    expect(screen.getByLabelText('페널티 사유')).toBeInTheDocument();

    rerender(<PenaltyRecordTable records={[createRecord({ id: 2 })]} isLoaded />);
    expect(screen.queryByLabelText('페널티 사유')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '수정' })).toBeEnabled();
  });

  it('취소하면 편집을 종료하고 아무것도 저장하지 않는다', async () => {
    const user = userEvent.setup();
    const { onUpdate } = renderTable({ records: [createRecord()] });

    await user.click(screen.getByRole('button', { name: '수정' }));
    await user.type(screen.getByLabelText('페널티 사유'), '추가 입력');
    await user.click(screen.getByRole('button', { name: '취소' }));

    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: '수정' })).toBeInTheDocument();
  });

  it('사유가 비어 있으면 저장할 수 없다', async () => {
    const user = userEvent.setup();
    renderTable({ records: [createRecord()] });

    await user.click(screen.getByRole('button', { name: '수정' }));
    await user.clear(screen.getByLabelText('페널티 사유'));

    expect(screen.getByRole('button', { name: '저장' })).toBeDisabled();
  });

  it('경고 내역은 점수를 수정할 수 없다', async () => {
    const user = userEvent.setup();
    renderTable({ records: [createRecord({ type: 'WARNING' })] });

    await user.click(screen.getByRole('button', { name: '수정' }));

    expect(screen.queryByLabelText('페널티 점수')).not.toBeInTheDocument();
  });

  it('한 행을 편집하는 동안 다른 행의 수정/삭제는 비활성화된다', async () => {
    const user = userEvent.setup();
    renderTable({
      records: [createRecord(), createRecord({ id: 2, reason: '회비 납부 지연' })],
    });

    await user.click(screen.getAllByRole('button', { name: '수정' })[0]);

    expect(screen.getByRole('button', { name: '수정' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();
  });

  it('삭제를 누르면 해당 내역을 전달한다', async () => {
    const user = userEvent.setup();
    const record = createRecord();
    const { onDelete } = renderTable({ records: [record] });

    await user.click(screen.getByRole('button', { name: '삭제' }));

    expect(onDelete).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: '삭제' }));
    expect(onDelete).toHaveBeenCalledWith(record);
  });
});
