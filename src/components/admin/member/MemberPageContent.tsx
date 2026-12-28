'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { MemberCardList } from '@/components/admin/member/MemberCardList';
import { MemberMobileSearchPage } from '@/components/admin/member/MemberMobileSearchPage';
import { MemberPageHeader } from '@/components/admin/member/MemberPageHeader';
import { MemberPageModals } from '@/components/admin/member/MemberPageModals';
import { MemberTable } from '@/components/admin/member/MemberTable';
import { MemberTopBar } from '@/components/admin/member/MemberTopBar';
import { MobileMemberTopBar } from '@/components/admin/member/MobileMemberTopBar';
import type { MemberViewMode } from '@/components/admin/member/MemberViewToggle';
import type { Member } from '@/types/admin/member';
import { EMPTY_MEMBER_PAGE, useAdminMembers, useAdminMembersInfinite } from '@/hooks/queries/admin';
import { useCardinals } from '@/hooks/queries';
import { useIntersectionObserver } from '@/hooks/board/useIntersectionObserver';
import { useIsMobile } from '@/hooks/useIsMobile';
import { useUserRole } from '@/stores';
import { cn } from '@/lib/cn';
import { AdminPageContainer } from '@/components/admin/AdminPageContainer';
import { useMemberBulkActions } from './hooks/useMemberBulkActions';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import {
  useAdminMemberSearch,
  useLatestAdminMember,
} from '@/hooks/queries/admin/useAdminMemberQueries';
import {
  getCommonPositionOption,
  MEMBER_SORT_PARAM,
  moveBannedToEnd,
  sortMembers,
} from '@/utils/admin/memberPageUtils';
import { useMemberListScrollRestoration } from './hooks/useMemberListScrollRestoration';
import { useMemberListState } from './hooks/useMemberListState';
import { useMemberSelection } from './hooks/useMemberSelection';

import { ChangePositionModal } from './modal/ChangePositionModal';
import { PositionOptionsEmptyDialog } from './modal/PositionOptionsEmptyDialog';
import { useUpdateMemberPositions } from '@/hooks/mutations/admin/useAdminPositionMutations';
import { usePositionChangeGuard } from './hooks/usePositionChangeGuard';

const MOBILE_MEMBER_PAGE_SIZE = 10;
const MEMBER_VIEW_MODE_QUERY_KEY = 'view';

const isMemberViewMode = (value: string | null): value is MemberViewMode =>
  value === 'table' || value === 'card';

function MemberPageContent() {
  const {
    options: positionOptions,
    ensureOptions: ensurePositionOptions,
    emptyDialogProps: positionEmptyDialogProps,
  } = usePositionChangeGuard();
  const { mutate: updatePositions } = useUpdateMemberPositions();
  const [isPositionOpen, setIsPositionOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [detailTarget, setDetailTarget] = useState<Member | null>(null);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const isMobile = useIsMobile();
  const viewModeParam = searchParams.get(MEMBER_VIEW_MODE_QUERY_KEY);
  const mobileViewMode: MemberViewMode = isMemberViewMode(viewModeParam) ? viewModeParam : 'table';
  const {
    page,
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
  } = useMemberListState();
  const keyword = searchQuery.trim();
  const debouncedKeyword = useDebouncedValue(keyword);
  const isSearching = keyword.length > 0;
  const isDebouncing = keyword !== debouncedKeyword;
  const {
    data: searchMembers = [],
    isPending: isSearchPending,
    isError: isSearchError,
  } = useAdminMemberSearch(
    debouncedKeyword,
    selectedCardinal === 'all' ? undefined : selectedCardinal,
    isSearching && !isDebouncing,
  );
  const isSearchLoading = isSearching && (isDebouncing || isSearchPending);
  const cardinalFilter = selectedCardinal === 'all' ? undefined : selectedCardinal;
  const sortParam = MEMBER_SORT_PARAM[sortBy];
  const { data: memberPageData } = useAdminMembers(
    page - 1,
    pageSize,
    !isMobile && !isSearching,
    cardinalFilter,
    sortParam,
  );
  const memberPage = memberPageData ?? EMPTY_MEMBER_PAGE;
  const {
    data: infiniteMembers = [],
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isSuccess: isInfiniteReady,
  } = useAdminMembersInfinite(
    MOBILE_MEMBER_PAGE_SIZE,
    isMobile && !isSearching,
    cardinalFilter,
    sortParam,
  );
  const members = isSearching
    ? isSearchLoading || isSearchError
      ? []
      : searchMembers
    : isMobile
      ? infiniteMembers
      : memberPage.content;
  // 목록 조회는 기수 필터와 정렬을 서버가 적용해 페이지 단위로 내려주므로 그대로 쓴다.
  // 검색 결과만 전체가 한 번에 오기 때문에 여기서 정렬해야 의도한 순서가 나온다.
  // 서버 정렬에 추방 여부가 없어, 추방된 멤버는 받아온 목록(PC는 현재 페이지) 안에서만 맨 뒤로 이동
  const sortedMembers = moveBannedToEnd(isSearching ? sortMembers(members, sortBy) : members);
  const totalPages = isSearching
    ? Math.max(Math.ceil(sortedMembers.length / pageSize), 1)
    : // 첫 응답 전에는 전체 페이지 수를 모르므로, 주소에서 복원한 페이지를 그대로 유지
      Math.max(memberPageData ? (memberPageData.totalPages ?? 1) : page, 1);
  const filteredMembers =
    isSearching && !isMobile
      ? sortedMembers.slice((page - 1) * pageSize, page * pageSize)
      : sortedMembers;
  const mobileTotalPages = 1;
  const contentRef = useMemberListScrollRestoration(
    isSearching ? null : `${pathname}?${searchParams.toString()}`,
    isMobile ? isInfiniteReady : memberPageData !== undefined,
    members.length,
  );
  const { ref: sentinelRef, isIntersecting } = useIntersectionObserver({ rootMargin: '160px' });
  const { data: cardinals = [] } = useCardinals();
  const myRole = useUserRole();
  const isLead = myRole === 'LEAD';
  const {
    selectedIds,
    selectedMembers,
    selectedCount,
    selectionBanAction,
    selectedClubMemberIds,
    selectedMemberCardinals,
    clearSelection,
    handleSelectionChange,
  } = useMemberSelection(members);
  const {
    forceConfirm,
    targetRole,
    targetBanAction,
    setForceConfirm,
    submitCardinalsChange,
    submitChangeRole,
    submitBan,
    submitRestore,
    handleChangeCardinalsForBulk,
    handleTransferLead,
    handleForceConfirm,
  } = useMemberBulkActions({
    cardinals,
    isLead,
    selectedMembers,
    selectedMemberCardinals,
    onActionSuccess: clearSelection,
  });

  useEffect(() => {
    if (isSearching || !isMobile || !isIntersecting || !hasNextPage || isFetchingNextPage) return;
    fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage, isIntersecting, isMobile, isSearching]);

  useEffect(() => {
    if (isMobile || page <= totalPages) return;
    const timeout = window.setTimeout(() => setPage(totalPages), 0);
    return () => window.clearTimeout(timeout);
  }, [isMobile, page, setPage, totalPages]);

  useEffect(() => {
    if (isMobile) return;
    const timeout = window.setTimeout(() => setIsMobileSearchOpen(false), 0);
    return () => window.clearTimeout(timeout);
  }, [isMobile]);

  const listedDetailMember = members.find((m) => m.id === detailTarget?.id);
  // 기수를 바꿔 현재 필터의 목록에서 빠져도 상세로 돌아올 수 있도록 목록 밖에서 조회
  const unlistedDetailMember = useLatestAdminMember(detailTarget, !listedDetailMember);
  const detailMember = listedDetailMember ?? unlistedDetailMember;

  const handleMemberAction = (m: Member) => {
    setDetailTarget(m);
  };

  // 센티널은 스크롤 주체 안에 있어야 한다. 표 뷰는 표 래퍼, 카드 뷰는 바깥 컨테이너가 스크롤한다.
  const mobileSentinel =
    isMobile && !isMobileSearchOpen ? (
      <div ref={sentinelRef} className="h-px w-full shrink-0" />
    ) : null;

  const handleCloseMobileSearch = () => {
    setIsMobileSearchOpen(false);
    resetSearch();
  };

  const handleMobileViewModeChange = (mode: MemberViewMode) => {
    const nextParams = new URLSearchParams(searchParams.toString());
    nextParams.set(MEMBER_VIEW_MODE_QUERY_KEY, mode);
    router.replace(`${pathname}?${nextParams.toString()}`, { scroll: false });
  };
  const memberSelectionBarProps = {
    selectedCount,
    onChangePosition: () => {
      if (ensurePositionOptions()) setIsPositionOpen(true);
    },
    targetRole,
    targetBanAction,
    onBack: clearSelection,
    onChangeRole: targetRole
      ? () => submitChangeRole(selectedClubMemberIds, targetRole)
      : undefined,
    onBan: targetBanAction === 'ban' ? () => submitBan(selectedClubMemberIds) : undefined,
    onRestore:
      targetBanAction === 'restore' ? () => submitRestore(selectedClubMemberIds) : undefined,
    onChangeCardinals: handleChangeCardinalsForBulk,
    selectedMemberName: selectedMembers[0]?.name,
    selectedMemberCardinals,
    onTransferLead:
      isLead && selectedCount === 1
        ? () => handleTransferLead(selectedMembers[0].clubMemberId)
        : undefined,
  };

  return (
    <>
      <AdminPageContainer
        className="max-tablet:!h-full max-tablet:!max-w-full max-tablet:!w-full max-tablet:!overflow-hidden max-tablet:!pr-0"
        innerClassName="max-tablet:!h-full max-tablet:!max-w-full max-tablet:!w-full max-tablet:!rounded-none max-tablet:overflow-hidden min-h-0"
      >
        <div
          className={cn('flex min-h-0 flex-1 flex-col', isMobileSearchOpen && 'max-tablet:hidden')}
        >
          {/* Selection top bar */}
          <MemberTopBar {...memberSelectionBarProps} />

          <MemberPageHeader
            pageSize={pageSize}
            onPageSizeChange={handlePageSizeChange}
            cardinals={cardinals}
            selectedCardinal={selectedCardinal}
            onSelectCardinal={handleSelectCardinal}
            sortBy={sortBy}
            onToggleSort={toggleSort}
            searchQuery={searchQuery}
            onSearchQueryChange={handleSearchQueryChange}
            mobileViewMode={mobileViewMode}
            onMobileViewModeChange={handleMobileViewModeChange}
            onOpenMobileSearch={() => setIsMobileSearchOpen(true)}
          />

          {isMobile && <MobileMemberTopBar {...memberSelectionBarProps} />}

          {isSearching && !isSearchLoading && isSearchError && (
            <p role="status" className="text-text-alternative px-700 py-400">
              검색에 실패했습니다. 잠시 후 다시 시도해주세요.
            </p>
          )}
          {/* Main content */}
          <div
            ref={contentRef}
            className={cn(
              // tablet:pb-32: 하단 선택 바(바닥에서 40px + 높이 62px)가 올라와도 목록 끝까지 볼 수 있는 여백
              'max-tablet:min-h-0 max-tablet:flex-1 tablet:pb-32 flex min-h-0 flex-col p-700',
              // 카드 뷰는 바깥이 세로 스크롤을 맡고, 표 뷰는 표 래퍼가 직접 스크롤한다.
              mobileViewMode === 'card'
                ? 'max-tablet:overflow-y-auto max-tablet:p-450'
                : 'max-tablet:overflow-hidden max-tablet:p-0',
            )}
          >
            <div
              className={cn(
                'max-tablet:flex max-tablet:min-h-0 max-tablet:flex-1 max-tablet:flex-col',
                mobileViewMode === 'card' && 'max-tablet:hidden',
              )}
            >
              {/* Member table */}
              <MemberTable
                scrollResetKey={`${page}:${pageSize}:${selectedCardinal}:${debouncedKeyword}:${sortBy}`}
                fixedHeight
                showEmptySearchResult={
                  isSearching && !isSearchLoading && !isSearchError && searchMembers.length === 0
                }
                members={filteredMembers}
                page={isMobile ? mobileTotalPages : page}
                totalPages={isMobile ? mobileTotalPages : totalPages}
                onPageChange={setPage}
                selectedIds={selectedIds}
                selectionBanAction={selectionBanAction}
                onSelectionChange={handleSelectionChange}
                onMemberAction={handleMemberAction}
                listFooter={mobileViewMode === 'table' ? mobileSentinel : null}
              />
            </div>

            {mobileViewMode === 'card' && (
              <>
                <MemberCardList
                  className="tablet:hidden"
                  members={filteredMembers}
                  page={mobileTotalPages}
                  totalPages={mobileTotalPages}
                  sortBy={sortBy}
                  onToggleSort={toggleSort}
                  onPageChange={setPage}
                  selectedIds={selectedIds}
                  selectionBanAction={selectionBanAction}
                  onSelectionChange={handleSelectionChange}
                  onMemberAction={handleMemberAction}
                />
                {mobileSentinel}
              </>
            )}
          </div>
        </div>

        {isMobile && isMobileSearchOpen && (
          <MemberMobileSearchPage
            searchQuery={searchQuery}
            isLoading={isSearchLoading}
            isError={isSearching && isSearchError}
            onSearchQueryChange={handleSearchQueryChange}
            onCancel={handleCloseMobileSearch}
            viewMode={mobileViewMode}
            members={filteredMembers}
            page={mobileTotalPages}
            totalPages={mobileTotalPages}
            sortBy={sortBy}
            onToggleSort={toggleSort}
            onPageChange={setPage}
            selectedIds={selectedIds}
            selectionBanAction={selectionBanAction}
            onSelectionChange={handleSelectionChange}
            onMemberAction={handleMemberAction}
            listFooter={!isSearching && <div ref={sentinelRef} className="h-px w-full shrink-0" />}
          />
        )}
      </AdminPageContainer>

      <ChangePositionModal
        open={isPositionOpen}
        onOpenChange={setIsPositionOpen}
        memberCount={selectedCount}
        memberName={selectedMembers[0]?.name}
        currentOption={getCommonPositionOption(selectedMembers)}
        options={positionOptions}
        onSubmit={(option) => {
          // 실패하면 낙관적 갱신이 되돌아가므로, 선택도 성공했을 때만 푼다.
          updatePositions(
            { clubMemberIds: selectedClubMemberIds, option },
            { onSuccess: clearSelection },
          );
        }}
      />

      <PositionOptionsEmptyDialog {...positionEmptyDialogProps} />

      <MemberPageModals
        detailMember={detailMember}
        forceConfirm={forceConfirm}
        isLead={isLead}
        onCloseDetail={() => setDetailTarget(null)}
        onCloseForceConfirm={() => setForceConfirm(null)}
        onConfirmForceChange={handleForceConfirm}
        onBan={submitBan}
        onRestore={submitRestore}
        onChangeRole={submitChangeRole}
        onChangeCardinals={submitCardinalsChange}
        onTransferLead={handleTransferLead}
      />
    </>
  );
}

export { MemberPageContent };
