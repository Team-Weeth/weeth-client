import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WaxNicknameDialog } from '@/components/minigame/wax/WaxNicknameDialog';
import { WAX_RANDOM_NICKNAMES } from '@/lib/minigame/waxIdentity';

function renderDialog(serverError?: string) {
  const props = {
    open: true,
    suggestion: '수상한 복학생',
    onEnter: jest.fn(),
    onCancel: jest.fn(),
  };
  const view = render(<WaxNicknameDialog {...props} serverError={serverError} />);
  return {
    ...view,
    props,
    rerenderWith: (next?: string) =>
      view.rerender(<WaxNicknameDialog {...props} serverError={next} />),
  };
}

describe('WaxNicknameDialog', () => {
  beforeEach(() => window.localStorage.clear());

  it('제목과 닫기·출석하기 버튼을 보여준다', () => {
    renderDialog();

    expect(screen.getByRole('dialog', { name: '닉네임 정하기' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '닫기' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '출석하기' })).toBeInTheDocument();
  });

  it('비워 두고 출석하면 서버가 추천한 랜덤 닉네임으로 입장한다', async () => {
    const user = userEvent.setup();
    const { props } = renderDialog();

    await user.click(screen.getByRole('button', { name: '출석하기' }));

    expect(props.onEnter).toHaveBeenCalledWith('수상한 복학생');
  });

  it('랜덤 닉네임 받기는 먼저 추천 이름을, 다음부터는 목록의 다른 이름을 채우고 그대로 입장할 수 있다', async () => {
    const user = userEvent.setup();
    const { props } = renderDialog();
    const input = screen.getByRole('textbox', { name: '닉네임' });
    const random = screen.getByRole('button', { name: '랜덤 닉네임 받기' });

    await user.click(random);
    expect(input).toHaveValue('수상한 복학생');

    await user.click(random);
    const next = (input as HTMLInputElement).value;
    expect(next).not.toBe('수상한 복학생');
    expect(WAX_RANDOM_NICKNAMES).toContain(next);

    // 띄어쓰기가 있어도 랜덤으로 받은 이름은 막지 않는다.
    await user.click(screen.getByRole('button', { name: '출석하기' }));
    expect(props.onEnter).toHaveBeenCalledWith(next);
  });

  it('규칙에 맞지 않는 이름은 오류를 보여주고 입장하지 않으며, 다시 입력하면 오류를 숨긴다', async () => {
    const user = userEvent.setup();
    const { props } = renderDialog();
    const input = screen.getByRole('textbox', { name: '닉네임' });

    await user.type(input, '왁 뿌!');
    await user.click(screen.getByRole('button', { name: '출석하기' }));

    expect(props.onEnter).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('띄어쓰기와 특수문자는 쓸 수 없어요.');
    expect(document.getElementById(input.getAttribute('aria-describedby') ?? '')).toBe(
      screen.getByRole('alert'),
    );

    await user.type(input, '볼');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('앞뒤 공백은 지우고 입장한다', async () => {
    const user = userEvent.setup();
    const { props } = renderDialog();

    await user.type(screen.getByRole('textbox', { name: '닉네임' }), ' 왁뿌볼고수 ');
    await user.click(screen.getByRole('button', { name: '출석하기' }));

    expect(props.onEnter).toHaveBeenCalledWith('왁뿌볼고수');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('직접 입력한 이름은 엔터로도 출석한다', async () => {
    const user = userEvent.setup();
    const { props } = renderDialog();

    await user.type(screen.getByRole('textbox', { name: '닉네임' }), '왁뿌볼고수{Enter}');

    expect(props.onEnter).toHaveBeenCalledWith('왁뿌볼고수');
  });

  it('서버가 이름을 거절하면 입력칸을 비우고, 다시 입력하기 시작하면 거절 문구를 숨긴다', async () => {
    const user = userEvent.setup();
    const { rerenderWith } = renderDialog();
    const input = screen.getByRole('textbox', { name: '닉네임' });
    await user.type(input, '왁뿌볼고수');

    rerenderWith('사용할 수 없는 닉네임이에요.');
    expect(input).toHaveValue('');
    expect(screen.getByRole('alert')).toHaveTextContent('사용할 수 없는 닉네임이에요.');

    await user.type(input, '새이름');
    expect(screen.queryByText('사용할 수 없는 닉네임이에요.')).not.toBeInTheDocument();
  });

  it('닫기를 누르면 입장을 취소한다', async () => {
    const user = userEvent.setup();
    const { props } = renderDialog();

    await user.click(screen.getByRole('button', { name: '닫기' }));

    expect(props.onCancel).toHaveBeenCalled();
  });
});
