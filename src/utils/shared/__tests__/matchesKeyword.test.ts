import { matchesKeyword, normalizeKeyword } from '@/utils/shared/matchesKeyword';

describe('normalizeKeyword', () => {
  it('공백을 제거하고 영문을 소문자로 바꾼다', () => {
    expect(normalizeKeyword(' Kim  MinJi ')).toBe('kimminji');
  });

  it('분해된 한글을 결합형으로 맞춘다', () => {
    const decomposed = '김민지'.normalize('NFD');

    expect(normalizeKeyword(decomposed)).toBe('김민지');
  });
});

describe('matchesKeyword', () => {
  it('검색어가 비어 있으면 항상 일치로 본다', () => {
    expect(matchesKeyword('김민지', '')).toBe(true);
    expect(matchesKeyword('김민지', '   ')).toBe(true);
  });

  it('값이 없으면 검색어가 있을 때 일치하지 않는다', () => {
    expect(matchesKeyword(null, '김')).toBe(false);
    expect(matchesKeyword(undefined, '김')).toBe(false);
    expect(matchesKeyword('', '김')).toBe(false);
  });

  it('성+이름 전체와 부분 검색이 모두 일치한다', () => {
    expect(matchesKeyword('김민지', '김민지')).toBe(true);
    expect(matchesKeyword('김민지', '민지')).toBe(true);
  });

  it('이름 사이에 공백이 있어도 성+이름 전체 검색이 일치한다', () => {
    expect(matchesKeyword('김 민지', '김민지')).toBe(true);
    expect(matchesKeyword('김민지', '김 민지')).toBe(true);
  });

  it('원문이 분해된 한글이어도 결합형 검색어와 일치한다', () => {
    expect(matchesKeyword('김민지'.normalize('NFD'), '김민지')).toBe(true);
  });

  it('영문 이름은 대소문자를 가리지 않는다', () => {
    expect(matchesKeyword('Kim Minji', 'minji')).toBe(true);
  });

  it('포함되지 않는 검색어는 일치하지 않는다', () => {
    expect(matchesKeyword('김민지', '박')).toBe(false);
  });
});
