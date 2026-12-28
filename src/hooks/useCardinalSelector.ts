'use client';

import { useCardinals } from '@/hooks/queries';
import { useClubId } from '@/stores';
import { useClubStore } from '@/stores/useClubStore';
import {
  useSelectedCardinalNumber,
  useSelectedCardinalActions,
} from '@/stores/useSelectedCardinalStore';

interface UseCardinalSelectorOptions {
  /** true이면 가장 최신 기수를 기본값으로 선택 */
  autoSelectLatest?: boolean;
  /** 선택 상태를 공유할 범위 키. 같은 scope끼리 페이지 이동 간 선택이 유지된다. */
  scope?: string;
}

function useCardinalSelector({
  autoSelectLatest = false,
  scope = 'default',
}: UseCardinalSelectorOptions = {}) {
  const clubId = useClubId();
  const { data: cardinals = [], isPending, isFetching, isError } = useCardinals();
  const selectedCardinalNumber = useSelectedCardinalNumber(clubId, scope);
  const { select } = useSelectedCardinalActions();

  const latestCardinal =
    cardinals.length > 0
      ? cardinals.reduce((max, c) => (c.cardinalNumber > max.cardinalNumber ? c : max))
      : undefined;

  // 스토어에 저장된 기수 번호를 현재 클럽의 기수 목록에서 되찾는다.
  // (클럽이 바뀌었거나 해당 기수가 사라졌으면 매칭되지 않아 자동으로 최신 기수로 대체된다)
  const selectedCardinal =
    selectedCardinalNumber != null
      ? cardinals.find((c) => c.cardinalNumber === selectedCardinalNumber)
      : undefined;

  // null은 "전체"를 명시적으로 선택한 상태라 autoSelectLatest로도 덮어쓰지 않는다.
  // undefined(아직 선택 안 함)일 때만 최신 기수로 대체한다.
  const isExplicitAll = selectedCardinalNumber === null;
  const activeCardinal = isExplicitAll
    ? undefined
    : (selectedCardinal ?? (autoSelectLatest ? latestCardinal : undefined));

  const setSelectedCardinalId = (id: number | null) => {
    if (!clubId) return;
    if (id === null) {
      select(clubId, scope, null);
      return;
    }
    const target = cardinals.find((c) => c.id === id);
    if (target) select(clubId, scope, target.cardinalNumber);
  };

  /** 기수 목록을 받기 전에도 쓸 수 있는 선택. 보존한 입력값을 작성하던 기수로 되돌릴 때 사용 */
  const selectCardinalNumber = (cardinalNumber: number | null) => {
    // 첫 effect에서 호출되면 렌더 시점의 clubId가 아직 비어 있을 수 있어 스토어에서 직접 조회
    const currentClubId = useClubStore.getState().clubId;
    if (currentClubId) select(currentClubId, scope, cardinalNumber);
  };

  return {
    cardinals,
    selectedCardinalId: activeCardinal?.id ?? null,
    setSelectedCardinalId,
    selectCardinalNumber,
    /** 목록을 받기 전에는 저장된 선택값. `null`은 전체이거나 선택한 적 없음 */
    currentCardinalNumber: activeCardinal?.cardinalNumber ?? selectedCardinalNumber ?? null,
    activeCardinal,
    latestCardinal,
    isLoading: isPending || (isFetching && cardinals.length === 0),
    // 조회 실패 시에도 cardinals는 빈 배열이라, 호출하는 쪽이 "기수 없음"과 구분할 수 있어야 한다.
    isError,
  };
}

export { useCardinalSelector };
