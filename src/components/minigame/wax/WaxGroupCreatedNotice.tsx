import DeleteIcon from '@/assets/icons/delete.svg';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { shareWaxGroup } from '@/lib/minigame/shareWaxGroup';
import { cn } from '@/lib/cn';
import type { WaxGroup } from '@/types/wax';

/** 그룹을 만들고 입장한 직후 한 번 띄우는 공유 안내. 공유에 성공하거나 닫을 때까지 유지 */
export function WaxGroupCreatedNotice({
  group,
  className,
  onClose,
}: {
  group: WaxGroup;
  className?: string;
  onClose: () => void;
}) {
  return (
    <section
      aria-label="팀 공유 안내"
      className={cn(
        'bg-container-neutral border-container-primary flex w-[min(340px,calc(100%-20px))] flex-col gap-300 rounded-[14px] border p-400 shadow-lg',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-200">
        <div className="min-w-0">
          <p className="typo-sub3 text-text-strong truncate">{group.name}</p>
          <p className="typo-caption1 text-text-alternative break-keep">
            팀을 만들었어요! 링크를 보내 친구를 불러보세요.
          </p>
        </div>
        <button
          type="button"
          aria-label="공유 안내 닫기"
          className="-mt-200 -mr-200 grid size-[40px] shrink-0 cursor-pointer place-items-center"
          onClick={onClose}
        >
          <Icon src={DeleteIcon} size={20} className="text-icon-normal" />
        </button>
      </div>
      <Button
        size="md"
        className="w-full"
        onClick={async () => {
          if (await shareWaxGroup(group.id, group.name)) onClose();
        }}
      >
        팀 링크 공유하기
      </Button>
    </section>
  );
}
