import { create } from 'zustand';
import { combine, devtools, persist } from 'zustand/middleware';
import { useShallow } from 'zustand/react/shallow';

/** 중단된 투어를 이어서 실행하기 위한 진행 상태 */
export interface TourProgress {
  /** 마지막으로 툴팁을 띄운 단계 index. 첫 툴팁 전이면 시작 단계 */
  index: number;
  startedAt: number;
  viewedStepIds: string[];
}

const initialState = {
  // key: `${userId}:${clubId}:${tourId}` → last version seen. Persisted.
  completed: {} as Record<string, number>,
  // Single "currently running" slot so only one tour plays at a time. Holds a TourDefinition.id
  // (not the TourId union — see .claude/rules/tour.md, registry.ts enforces registry membership). Memory-only.
  activeTourId: null as string | null,
  // e.g. an open modal that should hold off any tour. Memory-only.
  suppressors: [] as string[],
  // 투어 대상이 있는 모달처럼 지금 열려 있는 투어 컨텍스트. 열려 있는 동안엔 그 컨텍스트의 투어만 실행. Memory-only.
  contexts: [] as string[],
  // 지금 열려 있는 모달(ui/dialog·alert-dialog·Sheet·BottomSheet)의 id. 하나라도 있으면 페이지 투어 보류. Memory-only.
  openModals: [] as string[],
  // key는 completed와 동일. 보류로 중단된 투어의 진행 상태 — 모달이 닫히면 이 단계부터 재개. Memory-only.
  progress: {} as Record<string, TourProgress>,
  // false until the client has read persisted `completed` — gates first render. Memory-only.
  hasHydrated: false,
};

export type TourState = typeof initialState;

export const useTourStore = create(
  devtools(
    persist(
      combine(initialState, (set, get) => ({
        markSeen: (key: string, version: number) =>
          set(
            (state) => ({ completed: { ...state.completed, [key]: version } }),
            false,
            'markSeen',
          ),

        /** Acquires the single-tour lock. Returns false if another tour already holds it. */
        requestStart: (tourId: string) => {
          const { activeTourId } = get();
          if (activeTourId !== null && activeTourId !== tourId) return false;
          set({ activeTourId: tourId }, false, 'requestStart');
          return true;
        },
        finish: () => set({ activeTourId: null }, false, 'finish'),

        suppress: (id: string) =>
          set(
            (state) =>
              state.suppressors.includes(id) ? state : { suppressors: [...state.suppressors, id] },
            false,
            'suppress',
          ),
        release: (id: string) =>
          set(
            (state) => ({ suppressors: state.suppressors.filter((s) => s !== id) }),
            false,
            'release',
          ),

        enterContext: (id: string) =>
          set(
            (state) =>
              state.contexts.includes(id) ? state : { contexts: [...state.contexts, id] },
            false,
            'enterContext',
          ),
        leaveContext: (id: string) =>
          set(
            (state) => ({ contexts: state.contexts.filter((c) => c !== id) }),
            false,
            'leaveContext',
          ),

        holdForModal: (id: string) =>
          set(
            (state) =>
              state.openModals.includes(id) ? state : { openModals: [...state.openModals, id] },
            false,
            'holdForModal',
          ),
        releaseModalHold: (id: string) =>
          set(
            (state) => ({ openModals: state.openModals.filter((m) => m !== id) }),
            false,
            'releaseModalHold',
          ),

        saveProgress: (key: string, progress: TourProgress) =>
          set(
            (state) => ({ progress: { ...state.progress, [key]: progress } }),
            false,
            'saveProgress',
          ),
        clearProgress: (key: string) =>
          set(
            (state) => {
              if (!(key in state.progress)) return state;
              const rest = { ...state.progress };
              delete rest[key];
              return { progress: rest };
            },
            false,
            'clearProgress',
          ),
        getProgress: (key: string): TourProgress | undefined => get().progress[key],

        setHasHydrated: (hasHydrated: boolean) => set({ hasHydrated }, false, 'setHasHydrated'),
        reset: () => set(initialState, false, 'reset'),
      })),
      {
        name: 'weeth-tour',
        version: 1,
        partialize: (state) => ({ completed: state.completed }),
        onRehydrateStorage: () => (state) => {
          state?.setHasHydrated(true);
        },
      },
    ),
    { name: 'TourStore' },
  ),
);

export const useTourCompleted = () => useTourStore((store) => store.completed);
export const useTourHasHydrated = () => useTourStore((store) => store.hasHydrated);
export const useIsTourSuppressed = () => useTourStore((store) => store.suppressors.length > 0);
export const useActiveTourId = () => useTourStore((store) => store.activeTourId);
export const useTourContexts = () => useTourStore((store) => store.contexts);
export const useHasOpenModal = () => useTourStore((store) => store.openModals.length > 0);

export const useTourActions = () =>
  useTourStore(
    useShallow((store) => ({
      markSeen: store.markSeen,
      requestStart: store.requestStart,
      finish: store.finish,
      suppress: store.suppress,
      release: store.release,
      enterContext: store.enterContext,
      leaveContext: store.leaveContext,
      holdForModal: store.holdForModal,
      releaseModalHold: store.releaseModalHold,
      saveProgress: store.saveProgress,
      clearProgress: store.clearProgress,
      getProgress: store.getProgress,
      reset: store.reset,
    })),
  );
