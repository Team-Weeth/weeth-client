'use client';

import {
  SelectionCheckbox,
  type SelectionCheckboxProps,
} from '@/components/admin/SelectionCheckbox';
import { toastWarning } from '@/stores/useToastStore';

/** 멤버 선택 체크박스. 비활성 상태에서 누르면 선택할 수 없는 이유를 토스트로 안내 */
function MemberSelectionCheckbox({ disabled, onClick, ...props }: SelectionCheckboxProps) {
  return (
    <SelectionCheckbox
      {...props}
      disabled={disabled}
      onClick={(event) => {
        if (!disabled) {
          onClick(event);
          return;
        }
        // 행 클릭으로 상세가 열리는 것 방지
        event.stopPropagation();
        toastWarning('추방된 멤버와 함께 선택할 수 없어요');
      }}
    />
  );
}

export { MemberSelectionCheckbox };
