import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter, useSearchParams } from 'next/navigation';

import { ReleaseNoteSearch } from '@/components/release-note/ReleaseNoteSearch';

function mockKeyword(keyword: string) {
  jest
    .mocked(useSearchParams)
    .mockReturnValue(
      new URLSearchParams(keyword ? { q: keyword } : {}) as ReturnType<typeof useSearchParams>,
    );
}

describe('ReleaseNoteSearch', () => {
  beforeEach(() => {
    mockKeyword('');
    jest.mocked(useRouter().push).mockClear();
  });

  it('검색 폼과 입력창을 렌더링한다', () => {
    render(<ReleaseNoteSearch />);

    expect(screen.getByRole('search')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '업데이트 검색' })).toHaveValue('');
  });

  it('URL의 검색어로 입력창을 채운다', () => {
    mockKeyword('QR');
    render(<ReleaseNoteSearch />);

    expect(screen.getByRole('textbox', { name: '업데이트 검색' })).toHaveValue('QR');
  });

  it('입력값이 없으면 지우기 버튼을 보여주지 않는다', () => {
    render(<ReleaseNoteSearch />);

    expect(screen.queryByRole('button', { name: '검색어 지우기' })).not.toBeInTheDocument();
  });

  it('지우기 버튼을 누르면 입력값을 비우고 입력창에 포커스한다', async () => {
    const user = userEvent.setup();
    render(<ReleaseNoteSearch />);
    const input = screen.getByRole('textbox', { name: '업데이트 검색' });

    await user.type(input, '출석');
    await user.click(screen.getByRole('button', { name: '검색어 지우기' }));

    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(useRouter().push).not.toHaveBeenCalled();
  });

  it('검색 결과를 보고 있을 때 지우면 전체 목록으로 이동한다', async () => {
    const user = userEvent.setup();
    mockKeyword('QR');
    render(<ReleaseNoteSearch />);

    await user.click(screen.getByRole('button', { name: '검색어 지우기' }));

    expect(useRouter().push).toHaveBeenCalledWith('/release-notes');
  });
});
