import { matchesSearch } from '@/utils/shared/matchesSearch';

describe('matchesSearch', () => {
  it.each([
    ['알고리즘', '아'],
    ['알고리즘 스터디', '알고리즘 스'],
    ['스터디 알고리즘', '스터디 아'],
    ['정기모임', '정기모이'],
    ['힣', '히'],
    ['아이디어', '아'],
  ])('"%s"는 받침이 빠진 마지막 글자로 끝나는 "%s"와 일치한다', (text, query) => {
    expect(matchesSearch(text, query)).toBe(true);
  });

  it.each([
    ['알이', '아이'],
    ['아침', '알'],
    ['안내', '알'],
    ['얼음', '아'],
    ['잘', '아'],
    ['알고리즘', 'ㅇ'],
  ])('"%s"는 "%s"와 일치하지 않는다', (text, query) => {
    expect(matchesSearch(text, query)).toBe(false);
  });

  it('앞뒤 공백과 대소문자를 무시한다', () => {
    expect(matchesSearch('React 스터디', '  rEACT ')).toBe(true);
  });

  it.each(['', '   '])('빈 검색어("%s")는 값이 없어도 일치한다', (query) => {
    expect(matchesSearch('알고리즘', query)).toBe(true);
    expect(matchesSearch(null, query)).toBe(true);
  });

  it.each([null, undefined, ''])('값이 %s이면 검색어와 일치하지 않는다', (text) => {
    expect(matchesSearch(text, '아')).toBe(false);
  });

  it.each(['%', '\\', '(', '.', '[아'])('특수문자 "%s"를 일반 문자로 비교한다', (query) => {
    expect(matchesSearch('알고리즘', query)).toBe(false);
    expect(matchesSearch(`알고리즘 ${query}`, query)).toBe(true);
  });
});
