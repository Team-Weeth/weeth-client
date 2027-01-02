import { Tag, type TagProps } from '@/components/ui/tag';
import { cn } from '@/lib/cn';

interface EditSectionCardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'> {
  title: string;
  /** 고친 내용이 어디에 적용되는지 보여 주는 태그 문구 */
  scopeLabel: string;
  scopeVariant?: TagProps['variant'];
  description: string;
  /** 제목 위에 놓는 요소 (예: 동아리 로고) */
  leading?: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
}

/** '내 정보 수정' 화면의 섹션 카드. 제목 옆 태그로 적용 범위를 알린다. */
function EditSectionCard({
  title,
  scopeLabel,
  scopeVariant = 'neutral',
  description,
  leading,
  className,
  children,
  ref,
  ...props
}: EditSectionCardProps) {
  return (
    <section
      ref={ref}
      className={cn(
        'bg-container-neutral flex w-full flex-col gap-400 rounded-lg p-600',
        className,
      )}
      {...props}
    >
      <div className="flex flex-col gap-200">
        {leading}
        <div className="flex flex-wrap items-center gap-200">
          <h2 className="typo-sub1 text-text-normal">{title}</h2>
          <Tag variant={scopeVariant} className="h-6">
            {scopeLabel}
          </Tag>
        </div>
        <p className="typo-caption2 text-text-alternative">{description}</p>
      </div>
      <div className="flex w-full max-w-[640px] flex-col">{children}</div>
    </section>
  );
}

export { EditSectionCard, type EditSectionCardProps };
