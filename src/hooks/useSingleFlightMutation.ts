'use client';

import { useRef } from 'react';
import { useMutation, type UseMutationOptions } from '@tanstack/react-query';

/**
 * 앞선 요청이 끝날 때까지 `mutate`를 무시하는 `useMutation`. 생성처럼 두 번 보내면 안 되는 저장에 사용.
 * `isPending`은 다음 렌더에야 반영되어, 버튼이 비활성화되기 전에 들어온 더블클릭을 막지 못함.
 * `mutateAsync`는 막지 않음
 */
function useSingleFlightMutation<TData, TVariables>(
  options: UseMutationOptions<TData, Error, TVariables>,
) {
  const inFlightRef = useRef(false);

  const mutation = useMutation({
    ...options,
    onSettled: (...args) => {
      inFlightRef.current = false;
      return options.onSettled?.(...args);
    },
  });

  const mutate: typeof mutation.mutate = (variables, callbacks) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    mutation.mutate(variables, callbacks);
  };

  return { ...mutation, mutate };
}

export { useSingleFlightMutation };
