import { Icon } from '@/components/ui/Icon';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/Tooltip';
import { AdminSearchInput } from '@/components/admin/AdminSearchInput';
import { CardinalDropdown } from '@/components/admin/CardinalDropdown';
import InfoCircleIcon from '@/assets/icons/info_circle.svg';
import type { Cardinal } from '@/types/admin/cardinal';

interface ScheduleManagementHeaderProps {
  searchValue: string;
  onSearchValueChange: (value: string) => void;
  cardinals: Cardinal[];
  activeCardinal?: Cardinal;
  onCardinalSelect: (id: number) => void;
  onCardinalSelectAll: () => void;
}

function ScheduleManagementHeader({
  searchValue,
  onSearchValueChange,
  cardinals,
  activeCardinal,
  onCardinalSelect,
  onCardinalSelectAll,
}: ScheduleManagementHeaderProps) {
  return (
    <div className="mb-500 flex flex-wrap items-center gap-x-600 gap-y-300 self-stretch">
      <div className="flex shrink-0 items-center gap-200">
        <h1 className="typo-h2 text-text-strong shrink-0">일정 관리</h1>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label="도움말"
                className="flex items-center justify-center"
              >
                <Icon src={InfoCircleIcon} size={24} className="text-icon-disabled" />
              </button>
            </TooltipTrigger>
            <TooltipContent
              variant="dark-sm"
              side="bottom"
              sideOffset={8}
              align="start"
              alignOffset={-110}
              className="max-w-[539px]"
            >
              일반 일정과 세션 일정을 추가하고 수정하는 페이지입니다. 동아리 활동과 정기 모임 일정을
              관리할 수 있습니다.
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      {/* 최대 396px = 검색창 250 + 간격 12 + 기수 선택 134. 폭이 좁으면 검색창만 줄고,
          검색창이 150px보다 좁아질 폭(296px 미만)이면 제목 아래 줄로 내려감 */}
      <div className="ml-auto flex max-w-[396px] min-w-0 flex-1 basis-[296px] items-center gap-300">
        <AdminSearchInput
          value={searchValue}
          onValueChange={onSearchValueChange}
          placeholder="검색어를 입력하세요"
          className="min-w-0 flex-1"
        />
        <CardinalDropdown
          cardinals={cardinals}
          activeCardinal={activeCardinal}
          onSelect={onCardinalSelect}
          onSelectAll={onCardinalSelectAll}
          withCard={false}
        />
      </div>
    </div>
  );
}

export { ScheduleManagementHeader, type ScheduleManagementHeaderProps };
