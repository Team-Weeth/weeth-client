/**
 * 로그인 없는 왁뿌볼에서 같은 기기를 같은 사람으로 보기 위한 기기 토큰과 마지막 닉네임.
 * 시크릿 모드처럼 저장소를 못 쓰면 이번 방문 동안만 메모리에 둔다(랭킹은 새 사람으로 쌓인다).
 */
const TOKEN_KEY = 'wax:device-token';
const NICKNAME_KEY = 'wax:nickname';
/** 서버 `WaxPlayerToken` 형식과 같다. */
const TOKEN_PATTERN = /^[A-Za-z0-9-]{16,64}$/;
/** 서버 `WaxNickname` 직접 입력 규칙과 같다(2~8자 한글 완성형·영문·숫자). */
export const WAX_NICKNAME_PATTERN = /^[가-힣a-zA-Z0-9]{2,8}$/;

let memoryToken: string | null = null;

function read(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* 저장소를 못 쓰면 이번 방문 동안만 쓴다. */
  }
}

function randomToken() {
  // randomUUID는 보안 컨텍스트(https·localhost)에서만 있다. 사내망 IP로 띄운 dev 화면에서도 동작하게 대체한다.
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function waxDeviceToken() {
  const stored = read(TOKEN_KEY);
  if (stored && TOKEN_PATTERN.test(stored)) return stored;
  memoryToken ??= randomToken();
  write(TOKEN_KEY, memoryToken);
  return memoryToken;
}

export function savedWaxNickname() {
  return read(NICKNAME_KEY);
}

export function saveWaxNickname(name: string) {
  write(NICKNAME_KEY, name);
}

/** 직접 입력한 닉네임이 규칙에 맞지 않으면 안내 문구를, 맞으면 null을 돌려준다. */
export function waxNicknameError(name: string) {
  if (WAX_NICKNAME_PATTERN.test(name)) return null;
  // 시안의 오류 문구. 글자 수·자모만 입력처럼 다른 이유는 규칙 전체를 안내한다.
  if (/[^\p{L}\p{N}]/u.test(name)) return '띄어쓰기와 특수문자는 쓸 수 없어요.';
  return '2~8자의 한글·영문·숫자로 정해주세요.';
}

/**
 * '랜덤 닉네임 받기'로 고르는 이름. 서버 추천 닉네임과 같은 형식(꾸밈말 + 학생)이다.
 * 띄어쓰기가 있어 직접 입력 규칙 검사는 하지 않는다. 받아줄지는 서버가 정하고, 거절하면 모달에 문구가 뜬다.
 */
export const WAX_RANDOM_NICKNAMES = [
  '졸고 있는 새내기',
  '당당한 지각생',
  '수상한 복학생',
  '용감한 청강생',
  '배고픈 대학원생',
  '억울한 재수강생',
  '딴짓하는 장학생',
  '조용한 수강생',
  '뻔뻔한 지각생',
  '은밀한 지각생',
  '대담한 새내기',
  '들킬 뻔한 복학생',
  '긴장한 장학생',
  '수상한 뒷자리생',
  '눈치 빠른 신입생',
  '몰래 노는 과대표',
  '겁 없는 재수강생',
  '학점 잃은 새내기',
  '출석만 하는 복학생',
  '과제 밀린 복학생',
  '종강 찾는 대학생',
  '학식 먹는 지각생',
  '출튀하는 복학생',
  '밤샌 대학원생',
  '학점 줍는 재수강생',
  '은밀한 복학생',
  '수상한 새내기',
  '대담한 지각생',
];

/** 지금 이름과 다른 랜덤 닉네임 하나 */
export function randomWaxNickname(current: string, random: () => number = Math.random) {
  const choices = WAX_RANDOM_NICKNAMES.filter((name) => name !== current);
  return choices[Math.floor(random() * choices.length)];
}
