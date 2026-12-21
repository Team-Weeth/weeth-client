/**
 * 이름·학번·학과처럼 짧은 식별 문자열을 검색어와 부분 일치로 비교한다.
 *
 * 어드민 검색에서 "성+이름"(세 글자)은 결과가 없고 "이름"(두 글자)만 걸리는 사례가 있었다(WTH-90).
 * 원문과 검색어의 표기가 달라 생기는 경우 — 이름 사이에 섞여 들어간 공백,
 * macOS에서 입력·업로드되며 분해(NFD)된 한글, 영문 대소문자 — 를 양쪽 모두 같은 형태로
 * 맞춘 뒤 비교해 표기 차이로 결과가 비는 것을 막는다.
 */
function normalizeKeyword(value: string): string {
  return value.normalize('NFC').replace(/\s+/g, '').toLowerCase();
}

/** 검색어가 비어 있으면(공백만 입력 포함) 모든 값이 일치로 간주된다. */
function matchesKeyword(value: string | null | undefined, keyword: string): boolean {
  const normalizedKeyword = normalizeKeyword(keyword);
  if (!normalizedKeyword) return true;
  if (!value) return false;

  return normalizeKeyword(value).includes(normalizedKeyword);
}

export { matchesKeyword, normalizeKeyword };
