'use client';

import { useEffect } from 'react';
import { useParams } from 'next/navigation';

import { DuesSearchBar } from '@/components/admin/dues/DuesSearchBar';
import {
  duesMemberIdsScope,
  useDuesSetupValues,
  useDuesSetupActions,
} from '@/stores/useDuesSetupStore';
import { toastError } from '@/stores/useToastStore';
import { useDuesPaymentTargetsQuery } from '@/hooks/queries/admin/useDuesSetupQueries';
import { useSaveDuesPaymentTargets } from '@/hooks/mutations/admin/useDuesSetupMutations';

import { DuesMemberTable } from '@/components/admin/dues/setup/components/DuesMemberTable';
import { DuesPagination } from '@/components/admin/dues/setup/components/DuesPagination';
import { DuesSetupStep2Skeleton } from '@/components/admin/dues/setup/components/DuesSetupStepSkeleton';
import { DuesSetupStepIndicator } from '@/components/admin/dues/setup/components/DuesSetupStepIndicator';
import { DuesTabs } from '@/components/admin/dues/setup/components/DuesTabs';
import { NextButton } from '@/components/admin/dues/setup/components/NextButton';
import { PrevButton } from '@/components/admin/dues/setup/components/PrevButton';
import { SetupHeader } from '@/components/admin/dues/setup/components/SetupHeader';
import { useDuesSetupNavigation } from '@/hooks/admin/useDuesSetupNavigation';
import { useDuesStepNavigator } from '@/hooks/admin/useDuesStepNavigator';
import { usePaymentTargetFilter } from '@/hooks/admin/usePaymentTargetFilter';
import { useEnsureDuesAccountId } from '@/hooks/admin/useEnsureDuesAccountId';

function DuesSetupStep2() {
  const { clubId } = useParams<{ clubId: string }>();
  const { goToStep } = useDuesSetupNavigation();

  const { accountId, cardinalNumber, selectedMemberIds, memberIdsScope } = useDuesSetupValues();
  const { setField } = useDuesSetupActions();

  // 새로고침으로 accountId(메모리 전용)가 사라진 경우 초안을 재조회해 복구한다.
  useEnsureDuesAccountId(clubId);

  const { data, isPending } = useDuesPaymentTargetsQuery(clubId, accountId);
  const savePaymentTargets = useSaveDuesPaymentTargets(clubId, accountId, {
    onError: () => toastError('납부 대상 저장에 실패했습니다. 잠시 후 다시 시도해주세요.'),
  });

  const allTargets = data?.targets.content ?? [];

  const scope = accountId !== null ? duesMemberIdsScope(clubId, accountId) : null;

  // 서버의 기존 대상(TARGETED)을 store에 복원한다. 같은 장부에서는 1회만 수행해
  // 작성 중인 선택을 덮어쓰지 않고, 다른 동아리·기수의 장부를 열면 다시 복원한다.
  useEffect(() => {
    if (!data || scope === null || memberIdsScope === scope) return;

    const targetedIds = data.targets.content
      .filter((t) => t.targetStatus === 'TARGETED')
      .map((t) => t.paymentTargetInfo.clubMemberId);
    setField({ selectedMemberIds: targetedIds, memberIdsScope: scope });
  }, [data, scope, memberIdsScope, setField]);

  const {
    totalCount,
    selectedCount,
    tab,
    search,
    selectedSet,
    page,
    setPage,
    excludedCount,
    totalPages,
    pagedTargets,
    filteredTargets,
    handleTabChange,
    handleSearch,
  } = usePaymentTargetFilter(allTargets, selectedMemberIds);

  const toggleMember = (id: number) => {
    const next = selectedSet.has(id)
      ? selectedMemberIds.filter((x) => x !== id)
      : [...selectedMemberIds, id];
    setField({ selectedMemberIds: next });
  };

  // 전체선택은 현재 탭·검색으로 필터된 전체 대상(모든 페이지)을 기준으로 동작한다.
  const filteredIds = filteredTargets.map((t) => t.paymentTargetInfo.clubMemberId);
  const selectedFilteredCount = filteredIds.filter((id) => selectedSet.has(id)).length;
  const allSelected: boolean | 'indeterminate' =
    selectedFilteredCount === 0
      ? false
      : selectedFilteredCount === filteredIds.length
        ? true
        : 'indeterminate';

  const toggleAll = () => {
    if (selectedFilteredCount === filteredIds.length) {
      const filteredSet = new Set(filteredIds);
      setField({ selectedMemberIds: selectedMemberIds.filter((id) => !filteredSet.has(id)) });
    } else {
      setField({ selectedMemberIds: [...new Set([...selectedMemberIds, ...filteredIds])] });
    }
  };

  const commitStep = async () => {
    if (accountId === null) return false;
    if (selectedMemberIds.length === 0) {
      toastError('납부 대상을 1명 이상 선택해주세요.');
      return false;
    }

    // 스냅샷 방식(전체 교체): 선택된 대상 ID만 전달하면 미선택 회원은 자동 제외된다
    try {
      await savePaymentTargets.mutateAsync({ targetedClubMemberIds: selectedMemberIds });
      return true;
    } catch {
      return false;
    }
  };

  const { goNext, isEditMode } = useDuesStepNavigator(2, commitStep);

  // accountId 확보 전(skipToken) 또는 납부 대상 조회 중에는 스켈레톤을 노출한다.
  if (isPending) return <DuesSetupStep2Skeleton />;

  return (
    <div className="flex min-w-85 flex-col gap-700 p-700">
      {/* 헤더 */}
      <SetupHeader cardinalNumber={cardinalNumber} />

      <div className="flex flex-col gap-600">
        <DuesSetupStepIndicator currentStep={2} />

        <div className="bg-container-neutral flex flex-col gap-600 rounded-lg px-400 py-450">
          {/* 섹션 헤더 */}
          <div className="flex flex-col gap-200">
            <span className="typo-caption1 text-text-alternative">납부 대상 (2/5)</span>
            <h2 className="typo-h3 text-text-normal">이번 회비를 납부할 멤버를 선택해주세요</h2>
          </div>

          {/* 탭 + 검색 */}
          <div className="flex flex-col gap-400">
            <DuesTabs
              tabs={[
                { key: 'all', label: `전체 ${totalCount}` },
                { key: 'selected', label: `선택됨 ${selectedCount}` },
                { key: 'excluded', label: `제외됨 ${excludedCount}` },
              ]}
              activeTab={tab}
              onTabChange={handleTabChange}
            />

            {/* 검색바 */}
            <DuesSearchBar searchQuery={search} setSearchQuery={handleSearch} />
          </div>

          {/* 테이블 */}
          <DuesMemberTable
            pagedTargets={pagedTargets}
            selectedSet={selectedSet}
            toggleMember={toggleMember}
            toggleAll={toggleAll}
            allSelected={allSelected}
          />

          {/* 페이지네이션 */}
          {totalPages > 1 && (
            <DuesPagination page={page} totalPages={totalPages} onPageChange={setPage} />
          )}
        </div>
      </div>

      {/* 하단 네비게이션 */}
      <div className="flex items-center justify-between">
        <PrevButton handlePrev={() => goToStep(1)} disabled={isEditMode} />
        <NextButton
          handleNext={goNext}
          editMode={isEditMode}
          disabled={savePaymentTargets.isPending}
        />
      </div>
    </div>
  );
}

export { DuesSetupStep2 };
