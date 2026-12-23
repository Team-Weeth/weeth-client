'use client';

import { createContext, use, useEffect, useState } from 'react';

interface ScheduleFormDraftStore {
  has: (field: string) => boolean;
  read: (field: string) => unknown;
  write: (field: string, value: unknown) => void;
  clear: () => void;
}

/** 생성·수정 폼의 입력값 보관소. 화면이 직접 들고 있어 폼이 페이지와 모달 사이에서 다시 마운트돼도 유지 */
function createScheduleFormDraftStore(): ScheduleFormDraftStore {
  const values = new Map<string, unknown>();
  return {
    has: (field) => values.has(field),
    read: (field) => values.get(field),
    write: (field, value) => {
      values.set(field, value);
    },
    clear: () => values.clear(),
  };
}

const ScheduleFormDraftContext = createContext<ScheduleFormDraftStore | null>(null);

/**
 * 폼이 다시 마운트되면 보관된 값으로 시작하는 `useState`. Provider가 없으면 일반 `useState`와 같음
 * 보관소는 폼을 새로 열 때 비우므로 `field`는 한 폼 안에서만 겹치지 않으면 됨
 */
function useScheduleFormDraftState<T>(field: string, getInitial: () => T) {
  const store = use(ScheduleFormDraftContext);
  const [value, setValue] = useState<T>(() =>
    store?.has(field) ? (store.read(field) as T) : getInitial(),
  );

  useEffect(() => {
    store?.write(field, value);
  }, [store, field, value]);

  return [value, setValue] as const;
}

export {
  createScheduleFormDraftStore,
  ScheduleFormDraftContext,
  useScheduleFormDraftState,
  type ScheduleFormDraftStore,
};
