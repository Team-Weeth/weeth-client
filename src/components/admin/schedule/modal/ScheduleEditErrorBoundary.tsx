'use client';

import { Component, type ReactNode } from 'react';
import { isAxiosError } from 'axios';

interface ScheduleEditErrorBoundaryProps {
  /** 다시 렌더링하기 직전에 실행. 실패한 조회 캐시 제거용 */
  onReset: () => void;
  renderError: (reset: () => void) => ReactNode;
  children: ReactNode;
}

interface ScheduleEditErrorBoundaryState {
  hasError: boolean;
  error: unknown;
}

const INITIAL_STATE: ScheduleEditErrorBoundaryState = { hasError: false, error: null };

/** 수정 폼 조회 실패를 폼 안에서 안내하는 경계. 조회 외의 오류는 코드 결함이므로 상위 `error.tsx`로 전달 */
class ScheduleEditErrorBoundary extends Component<
  ScheduleEditErrorBoundaryProps,
  ScheduleEditErrorBoundaryState
> {
  state = INITIAL_STATE;

  static getDerivedStateFromError(error: unknown): ScheduleEditErrorBoundaryState {
    return { hasError: true, error };
  }

  reset = () => {
    this.props.onReset();
    this.setState(INITIAL_STATE);
  };

  render() {
    const { hasError, error } = this.state;
    if (!hasError) return this.props.children;
    if (!isAxiosError(error)) throw error;
    return this.props.renderError(this.reset);
  }
}

export { ScheduleEditErrorBoundary, type ScheduleEditErrorBoundaryProps };
