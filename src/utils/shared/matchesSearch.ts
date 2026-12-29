const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;
/** 초성·중성이 같은 글자 수 (받침 없음 + 받침 27종) */
const FINAL_CONSONANT_COUNT = 28;

/**
 * 화면에서 거르는 검색의 공용 일치 조건. 앞뒤 공백·대소문자를 무시하고, 빈 검색어는 모두 일치.
 * 검색어의 마지막 글자에 받침이 없으면 아직 입력 중인 글자로 보고 받침이 붙은 글자도 일치 ("아" → "알고리즘")
 */
function matchesSearch(text: string | null | undefined, query: string): boolean {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return true;
  if (!text) return false;

  const normalizedText = text.toLowerCase();
  if (normalizedText.includes(normalizedQuery)) return true;

  const lastCode = normalizedQuery.charCodeAt(normalizedQuery.length - 1);
  const isOpenSyllable =
    lastCode >= HANGUL_FIRST &&
    lastCode <= HANGUL_LAST &&
    (lastCode - HANGUL_FIRST) % FINAL_CONSONANT_COUNT === 0;
  if (!isOpenSyllable) return false;

  const head = normalizedQuery.slice(0, -1);
  return Array.from({ length: FINAL_CONSONANT_COUNT - 1 }, (_, i) =>
    String.fromCharCode(lastCode + i + 1),
  ).some((syllable) => normalizedText.includes(head + syllable));
}

export { matchesSearch };
