import { useState } from 'react';
import { useSearchParams } from 'next/navigation';

import type { MemberPageSize } from '@/components/admin/member/MemberPageSizeSelector';
import type { MemberSortBy } from '@/utils/admin/memberPageUtils';

const DEFAULT_PAGE_SIZE: MemberPageSize = 10;

const parsePositiveInt = (value: string | null) =>
  value && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null;

/** 서버 요청 없이 주소만 변경. 연달아 호출해도 덮어쓰지 않도록 현재 주소를 기준으로 갱신 */
function updateListParams(updates: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);
  Object.entries(updates).forEach(([key, value]) => {
    if (value === null) params.delete(key);
    else params.set(key, value);
  });
  const query = params.toString();
  // 같은 주소로 다시 쓰면 히스토리 state에 남긴 스크롤 복원용 방문 ID만 지워지므로 생략
  if (query === new URLSearchParams(window.location.search).toString()) return;
  window.history.replaceState(
    null,
    '',
    query ? `${window.location.pathname}?${query}` : window.location.pathname,
  );
}

/**
 * 멤버 목록의 페이지·개수·기수·정렬은 URL에 두어 다른 페이지에 다녀와도 뒤로가기로 복원
 * 검색어는 이름 같은 개인정보라 주소에서 제외하고, 검색 결과의 페이지도 따로 관리
 */
function useMemberListState() {
  const searchParams = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchPage, setSearchPage] = useState(1);

  const isSearching = searchQuery.trim().length > 0;
  const listPage = parsePositiveInt(searchParams.get('page')) ?? 1;
  const sizeParam = parsePositiveInt(searchParams.get('size'));
  const pageSize: MemberPageSize =
    sizeParam === 20 || sizeParam === 50 ? sizeParam : DEFAULT_PAGE_SIZE;
  const selectedCardinal: number | 'all' = parsePositiveInt(searchParams.get('cardinal')) ?? 'all';
  const sortBy: MemberSortBy = searchParams.get('sort') === 'name' ? 'name' : 'cardinal';

  const setPage = (page: number) => {
    if (isSearching) setSearchPage(page);
    else updateListParams({ page: page > 1 ? String(page) : null });
  };

  const handlePageSizeChange = (size: MemberPageSize) => {
    updateListParams({ size: size === DEFAULT_PAGE_SIZE ? null : String(size), page: null });
    setSearchPage(1);
  };

  const handleSelectCardinal = (cardinal: number | 'all') => {
    updateListParams({ cardinal: cardinal === 'all' ? null : String(cardinal), page: null });
    setSearchPage(1);
  };

  const handleSearchQueryChange = (query: string) => {
    setSearchQuery(query);
    setSearchPage(1);
  };

  const toggleSort = () => {
    updateListParams({ sort: sortBy === 'cardinal' ? 'name' : null });
  };

  const resetSearch = () => handleSearchQueryChange('');

  return {
    page: isSearching ? searchPage : listPage,
    pageSize,
    selectedCardinal,
    sortBy,
    searchQuery,
    setPage,
    handlePageSizeChange,
    handleSelectCardinal,
    handleSearchQueryChange,
    toggleSort,
    resetSearch,
  };
}

export { useMemberListState };
