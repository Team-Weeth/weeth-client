/** 마지막으로 만들거나 링크로 들어온 자유 그룹. 다음 방문과 동아리 이벤트 페이지에서도 같은 그룹으로 기록하기 위한 저장값 */
const GROUP_KEY = 'wax:group';
/** 서버 `WaxGroupId` 형식 */
const GROUP_ID_PATTERN = /^[a-z0-9]{12}$/;
/** 서버 `WaxGroupName` 규칙(2~20자 한글 완성형·영문·숫자, 단어 사이 띄어쓰기 한 칸) */
const GROUP_NAME_PATTERN = /^(?=.{2,20}$)[가-힣a-zA-Z0-9]+( [가-힣a-zA-Z0-9]+)*$/;

export const WAX_GROUP_NAME_MAX = 20;

export type WaxGroupSource = 'link' | 'saved';

export function parseWaxGroupId(value: string | null | undefined) {
  return value && GROUP_ID_PATTERN.test(value) ? value : null;
}

export function waxGroupNameError(name: string) {
  if (!name) return '팀 이름을 입력해주세요.';
  return GROUP_NAME_PATTERN.test(name) ? null : '2~20자의 한글·영문·숫자로 정해주세요.';
}

export function saveWaxGroupId(id: string) {
  try {
    window.localStorage.setItem(GROUP_KEY, id);
  } catch {
    /* 저장소를 못 쓰면 이번 방문 동안만 유지 */
  }
}

/** 저장된 그룹이 없을 때만 저장. 아직 확인하지 못한 링크의 그룹으로 원래 그룹을 덮어쓰지 않기 위한 조건 */
export function saveWaxGroupIdIfEmpty(id: string) {
  try {
    if (!parseWaxGroupId(window.localStorage.getItem(GROUP_KEY))) saveWaxGroupId(id);
  } catch {
    /* 저장소를 못 쓰면 이번 방문 동안만 유지 */
  }
}

/** 저장된 그룹이 `id`일 때만 삭제. 잘못된 링크를 눌렀다고 원래 그룹을 잃지 않기 위한 조건 */
export function clearWaxGroupId(id: string) {
  try {
    if (window.localStorage.getItem(GROUP_KEY) === id) window.localStorage.removeItem(GROUP_KEY);
  } catch {
    /* 저장소를 못 쓰면 지울 값도 없음 */
  }
}

/** 이번 방문에서 쓸 그룹. 공유 링크가 저장된 그룹보다 우선 */
export function initialWaxGroup(): { id: string; source: WaxGroupSource } | null {
  const linked = parseWaxGroupId(new URLSearchParams(window.location.search).get('group'));
  if (linked) return { id: linked, source: 'link' };
  try {
    const saved = parseWaxGroupId(window.localStorage.getItem(GROUP_KEY));
    return saved ? { id: saved, source: 'saved' } : null;
  } catch {
    return null;
  }
}

/** 링크의 그룹을 주소에서 제거. 남겨 두면 새로고침할 때 새로 만든 그룹 대신 예전 링크의 그룹을 사용 */
export function removeLinkedWaxGroup() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('group')) return;
  url.searchParams.delete('group');
  window.history.replaceState(window.history.state, '', url);
}

export function waxGroupUrl(id: string) {
  return `${window.location.origin}/play/wax?group=${id}`;
}
