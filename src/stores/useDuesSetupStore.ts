import { create } from 'zustand';
import { combine, devtools, persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';

import type { CarryOverSource } from '@/types/admin/dues';

const initialState = {
  // 입력한 계정과 동아리. 만료 후 다른 계정으로 로그인하거나 동아리를 바꾸면 값을 비우는 기준
  ownerKey: null as string | null,
  accountId: null as number | null,
  // 메인 화면에서 막 신규 진입했는지 여부 (메모리 전용 — partialize 제외)
  // true일 때만 step1에서 "이어서 작성" alert를 노출한다.
  isFreshEntry: false,
  // 최종 확인(5)에서 편집 버튼으로 진입했을 때 "돌아갈 스텝" (메모리 전용 — partialize 제외)
  // null이면 일반 선형 흐름, 값이 있으면 "다음으로" 대신 해당 스텝으로 복귀한다.
  returnStep: null as number | null,
  cardinalNumber: 0,
  // Step 1: 기본 정보
  amount: '',
  name: '',
  description: '',
  // Step 2: 납부 대상
  selectedMemberIds: [] as number[],
  // selectedMemberIds를 서버 값으로 복원한 장부의 식별자(duesMemberIdsScope).
  // 단순 boolean이면 localStorage에 남은 "복원 완료" 표시 때문에 다른 기수·동아리의
  // 장부를 열어도 이전 선택이 그대로 남아, 실제 납부 대상이 선택되지 않은 것으로
  // 보였다(WTH-91). 장부가 바뀌면 값이 달라져 서버 기준으로 다시 복원된다.
  memberIdsScope: null as string | null,
  // Step 3: 이월 설정
  carryOverOption: 'none' as 'none' | 'carry',
  // Step3에서 조회한 이전 기수 잔액 정보 (메모리 전용 — partialize 제외)
  // 새로고침/재접속 시 null로 초기화되며, Step5는 이때 회비 등록 현황 조회로 복구한다.
  previousAccount: null as CarryOverSource | null,
  // 이전 기수 정보가 없을 때 직접 입력하는 이월 금액 (숫자 문자열)
  carryOverAmount: '',
  carryOverDescription: '',
  carryOverInitialized: false,
  // Step 4: 계좌 공개
  accountNumber: '',
  bankName: '',
  accountHolder: '',
  accountGuide: '',
  isAccountPublic: false,
};

export type DuesSetupState = typeof initialState;

/** memberIdsScope 값. 동아리와 장부(accountId)가 함께 바뀌어야 같은 선택으로 취급한다. */
export function duesMemberIdsScope(clubId: string, accountId: number) {
  return `${clubId}:${accountId}`;
}

export const useDuesSetupStore = create(
  devtools(
    persist(
      combine(initialState, (set) => ({
        setField: (field: Partial<DuesSetupState>) => set(field, false, 'setField'),
        reset: () =>
          set((state) => ({ ...initialState, ownerKey: state.ownerKey }), false, 'reset'),
        /** 다른 계정·동아리의 입력값을 비우고 소유자 교체. 신규 진입 여부는 이번 진입의 값이므로 유지 */
        claim: (ownerKey: string) =>
          set(
            (state) => ({ ...initialState, isFreshEntry: state.isFreshEntry, ownerKey }),
            false,
            'claim',
          ),
      })),
      {
        name: 'duesSetup',
        // accountId는 메모리에만 유지 (새로고침/재접속 시 null 초기화 → 초안 생성 API 재호출)
        // 같은 세션 내 Step2 → Step1 이동 시에는 메모리 값으로 재호출 방지
        partialize: (state) => ({
          ownerKey: state.ownerKey,
          // 최종 확인(5)에서 편집 진입 시 새로고침해도 편집 모드/복귀 스텝이 유지되도록 persist한다.
          // 저장 완료 시 null로 클리어되고, 신규 진입은 reset()을 거치므로 잔존값은 정리된다.
          returnStep: state.returnStep,
          cardinalNumber: state.cardinalNumber,
          amount: state.amount,
          name: state.name,
          description: state.description,
          selectedMemberIds: state.selectedMemberIds,
          memberIdsScope: state.memberIdsScope,
          carryOverOption: state.carryOverOption,
          carryOverAmount: state.carryOverAmount,
          carryOverDescription: state.carryOverDescription,
          carryOverInitialized: state.carryOverInitialized,
          accountNumber: state.accountNumber,
          bankName: state.bankName,
          accountHolder: state.accountHolder,
          accountGuide: state.accountGuide,
          isAccountPublic: state.isAccountPublic,
        }),
        // 구 버전 localStorage에 accountId가 남아있어도 항상 null로 초기화
        merge: (persisted, current) => ({
          ...current,
          ...(persisted as Partial<DuesSetupState>),
          accountId: null,
        }),
      },
    ),
    { name: 'DuesSetupStore' },
  ),
);

export const useDuesSetupValues = () =>
  useDuesSetupStore(
    useShallow((state) => ({
      accountId: state.accountId,
      isFreshEntry: state.isFreshEntry,
      returnStep: state.returnStep,
      cardinalNumber: state.cardinalNumber,
      amount: state.amount,
      name: state.name,
      description: state.description,
      selectedMemberIds: state.selectedMemberIds,
      memberIdsScope: state.memberIdsScope,
      carryOverOption: state.carryOverOption,
      previousAccount: state.previousAccount,
      carryOverAmount: state.carryOverAmount,
      carryOverDescription: state.carryOverDescription,
      carryOverInitialized: state.carryOverInitialized,
      accountNumber: state.accountNumber,
      bankName: state.bankName,
      accountHolder: state.accountHolder,
      accountGuide: state.accountGuide,
      isAccountPublic: state.isAccountPublic,
    })),
  );

export const useDuesSetupOwnerKey = () => useDuesSetupStore((state) => state.ownerKey);

export const useDuesSetupActions = () =>
  useDuesSetupStore(
    useShallow((state) => ({
      setField: state.setField,
      reset: state.reset,
      claim: state.claim,
    })),
  );
