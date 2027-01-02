import AdminFilterIcon from '@/assets/icons/admin/ic_admin_filter.svg';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import type { Member } from '@/types/admin/member';
import type { MemberSortBy } from '@/utils/admin/memberPageUtils';
import {
  getSelectAllTargets,
  isSelectionBlocked,
  type SelectionBanAction,
} from '@/utils/admin/memberBulkActions';
import { MemberCard } from './MemberCard';
import { MemberSelectionCheckbox } from '@/components/admin/member/MemberSelectionCheckbox';
import { TablePagination } from '@/components/admin/TablePagination';

interface MemberCardListProps extends React.HTMLAttributes<HTMLDivElement> {
  members: Member[];
  page: number;
  totalPages: number;
  sortBy: MemberSortBy;
  selectedIds: Set<string>;
  /** 지금 선택이 추방된 멤버인지 여부. 다른 쪽 멤버의 선택 차단용 */
  selectionBanAction?: SelectionBanAction;
  onPageChange: (page: number) => void;
  onToggleSort: () => void;
  onSelectionChange: (ids: Set<string>) => void;
  onMemberAction?: (member: Member) => void;
  showSortControl?: boolean;
}

function MemberCardList({
  className,
  members,
  page,
  totalPages,
  sortBy,
  selectedIds,
  selectionBanAction = null,
  onPageChange,
  onToggleSort,
  onSelectionChange,
  onMemberAction,
  showSortControl = true,
  ...props
}: MemberCardListProps) {
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const selectAllTargets = getSelectAllTargets(members, selectionBanAction);
  const isAllSelected =
    selectAllTargets.length > 0 && selectAllTargets.every((member) => selectedIds.has(member.id));
  const hasAnySelected = members.some((member) => selectedIds.has(member.id));
  const isPartiallySelected = hasAnySelected && !isAllSelected;

  const toggleAll = () => {
    const next = new Set(selectedIds);
    if (isAllSelected) {
      selectAllTargets.forEach((member) => next.delete(member.id));
    } else {
      selectAllTargets.forEach((member) => next.add(member.id));
    }
    onSelectionChange(next);
  };

  const toggleOne = (id: string) => {
    const next = new Set(selectedIds);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onSelectionChange(next);
  };

  return (
    <div className={cn('flex flex-col', className)} {...props}>
      <div className="mb-[12px] flex items-center justify-between">
        <div className="typo-body1 text-text-alternative flex cursor-pointer items-center gap-200">
          <MemberSelectionCheckbox
            checked={isAllSelected}
            partial={isPartiallySelected}
            disabled={members.length > 0 && selectAllTargets.length === 0}
            className="p-0"
            ariaLabel="현재 페이지 멤버 전체 선택"
            checkedLabel="현재 페이지 전체 선택됨"
            uncheckedLabel="현재 페이지 전체 선택 안됨"
            onClick={(event) => {
              event.stopPropagation();
              toggleAll();
            }}
          />
          전체 선택
        </div>

        {showSortControl && (
          <button
            type="button"
            onClick={onToggleSort}
            className="text-text-alternative typo-button2 flex cursor-pointer items-center justify-center gap-100 rounded-sm bg-neutral-200 px-300 py-200"
            aria-label={`${sortBy === 'cardinal' ? '이름' : '기수'} 순으로 정렬`}
          >
            <Icon src={AdminFilterIcon} size={16} className="text-icon-alternative" />
            {sortBy === 'cardinal' ? '기수 순' : '이름 순'}
          </button>
        )}
      </div>

      <div className="flex flex-col gap-400">
        {members.map((member) => (
          <MemberCard
            key={member.id}
            member={member}
            selected={selectedIds.has(member.id)}
            selectionDisabled={
              !selectedIds.has(member.id) && isSelectionBlocked(member, selectionBanAction)
            }
            onToggleSelection={toggleOne}
            onMemberAction={onMemberAction}
          />
        ))}
      </div>

      {totalPages > 1 && (
        <TablePagination page={currentPage} totalPages={totalPages} onPageChange={onPageChange} />
      )}
    </div>
  );
}

export { MemberCardList, type MemberCardListProps };
