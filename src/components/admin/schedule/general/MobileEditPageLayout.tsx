'use client';

import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';
import { DiscardConfirmArea } from '@/components/admin/schedule/modal/DiscardConfirmArea';
import { TourModalHold } from '@/components/tour/TourModalHold';
import AdminBackIcon from '@/assets/icons/admin/ic_admin_back.svg';
import AdminMeatballIcon from '@/assets/icons/admin/ic_admin_meatball.svg';
import { ADMIN_DEFAULT_TYPO } from '@/constants/admin/typography.constants';

/**
 * 시안의 입력칸은 흰 페이지 위의 회색(container-neutral-interaction)이다. 공용 폼 컴포넌트는 회색 모달 위에서
 * 쓰도록 흰 배경(bg-container-neutral)이라, 폼 영역 안에서만 토큰을 바꿔 공용 컴포넌트를 고치지 않고 맞춘다.
 * 색 토큰이 `@theme inline`이라 유틸은 `--color-*`가 아닌 원본 변수(`--container-neutral`)를 직접 참조한다.
 * 달력·시간 선택 팝오버는 body로 포털되므로 영향을 받지 않는다.
 */
const PAGE_FIELD_SURFACE_CLASS = '[--container-neutral:var(--container-neutral-interaction)]';

interface MobileEditPageLayoutProps {
  title: string;
  /** 뒤로 가기. 변경사항이 있으면 폐기 확인을 띄우는 흐름은 호출하는 쪽이 정한다. */
  onBack: () => void;
  discardOpen: boolean;
  onDiscardOpenChange: (open: boolean) => void;
  onDiscardConfirm: () => void;
  /** 더보기 메뉴(삭제하기). 삭제 확인 다이얼로그를 메뉴에 붙여야 하는 경우를 위해 감싸는 함수를 받는다. */
  renderMenu: (menu: React.ReactNode) => React.ReactNode;
  onDeleteSelect: () => void;
  /** 하단 저장 버튼. 반복 세션처럼 저장 전 확인이 필요하면 감싼 채로 넘긴다. */
  footer: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * 모바일 일정·세션 수정 페이지 틀 (Figma 16148:103709, 16149:104092).
 * 헤더(뒤로 가기·제목·더보기) + 스크롤되는 폼 + 하단 저장 바. 화면 높이에 고정하고 폼만 스크롤한다.
 */
function MobileEditPageLayout({
  title,
  onBack,
  discardOpen,
  onDiscardOpenChange,
  onDiscardConfirm,
  renderMenu,
  onDeleteSelect,
  footer,
  children,
  className,
}: MobileEditPageLayoutProps) {
  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="더보기"
          className="bg-button-neutral flex size-[30px] shrink-0 cursor-pointer items-center justify-center rounded-[10px]"
        >
          <Icon src={AdminMeatballIcon} size={20} className="text-icon-normal" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem destructive onSelect={onDeleteSelect}>
          삭제하기
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <MobileEditPageFrame
      className={className}
      title={title}
      footer={footer}
      back={
        <DiscardConfirmArea
          open={discardOpen}
          onOpenChange={onDiscardOpenChange}
          onConfirm={onDiscardConfirm}
          placement="below-left"
        >
          <BackButton onClick={onBack} />
        </DiscardConfirmArea>
      }
      action={renderMenu(menu)}
    >
      {children}
    </MobileEditPageFrame>
  );
}

function BackButton({ onClick }: { onClick?: () => void }) {
  return (
    <button
      type="button"
      aria-label="뒤로 가기"
      className="flex size-8 shrink-0 cursor-pointer items-center justify-center"
      onClick={onClick}
    >
      <Icon src={AdminBackIcon} size={24} className="text-icon-normal" />
    </button>
  );
}

interface MobileEditPageFrameProps {
  title: string;
  back: React.ReactNode;
  action?: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/** 헤더·폼·하단 바 배치만 담당. 수정 로딩 화면과 생성 페이지도 같은 틀 사용 */
function MobileEditPageFrame({
  title,
  back,
  action,
  footer,
  children,
  className,
}: MobileEditPageFrameProps) {
  return (
    // 위쪽 12px: 목록 화면과 같은 어드민 상단 바 아래 여백
    <section
      aria-label={title}
      className={cn('bg-container-neutral flex h-full flex-col overflow-hidden pt-300', className)}
    >
      {/* 목록 화면이 숨겨져 페이지 투어의 대상이 없으므로 모달처럼 보류 */}
      <TourModalHold />
      {/* Page navigation — 목록 화면과 같은 높이 40, padding 4/8. 아래 12px은 시안의 헤더 묶음 padding */}
      <div className="flex shrink-0 flex-col pb-300">
        <div className="flex h-10 flex-col items-start gap-100 self-stretch px-200 py-100">
          <div className="flex h-8 w-full items-center justify-between">
            <div className="flex min-w-0 items-center">
              {back}
              {/* 디자인은 default Sub1(18px). 어드민 영역의 typo-sub1은 16px이다. */}
              <h1 className={cn(ADMIN_DEFAULT_TYPO.sub1, 'text-text-normal truncate')}>{title}</h1>
            </div>
            {action}
          </div>
        </div>
      </div>

      <div
        className={cn(
          'min-h-0 flex-1 overflow-y-auto overscroll-contain px-450 pt-200 pb-600',
          PAGE_FIELD_SURFACE_CLASS,
        )}
      >
        {children}
      </div>

      {/* 하단 저장 바 — 목록 화면의 생성 바와 같은 padding 12/18/40 */}
      <div
        className="bg-container-neutral shrink-0 px-450 pt-300"
        style={{ paddingBottom: 'max(40px, env(safe-area-inset-bottom, 40px))' }}
      >
        {footer}
      </div>
    </section>
  );
}

/** 저장 버튼 — 시안 default/Button1(16px), 너비 339 */
function MobileEditSaveButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      variant="primary"
      size="lg"
      className={cn(ADMIN_DEFAULT_TYPO.button1, 'w-full', className)}
      {...props}
    >
      저장
    </Button>
  );
}

/** 상세를 불러오는 동안 같은 틀에 필드 자리만 보여준다. */
function MobileEditPageLoading({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <MobileEditPageFrame
      title={title}
      back={<BackButton onClick={onBack} />}
      footer={<MobileEditSaveButton disabled />}
    >
      <div className="flex flex-col gap-400" aria-busy>
        {['h-12', 'h-10', 'h-10', 'h-12', 'h-37.5'].map((height, index) => (
          <div key={index} className="flex flex-col gap-200">
            <Skeleton className="h-4 w-20" />
            <Skeleton className={cn(height, 'w-full rounded-sm')} />
          </div>
        ))}
      </div>
    </MobileEditPageFrame>
  );
}

/** 상세 조회 실패 화면. 저장할 내용이 없으므로 저장 버튼은 비활성화 */
function MobileEditPageError({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) {
  return (
    <MobileEditPageFrame
      title={title}
      back={<BackButton onClick={onBack} />}
      footer={<MobileEditSaveButton disabled />}
    >
      {children}
    </MobileEditPageFrame>
  );
}

export {
  BackButton,
  MobileEditPageError,
  MobileEditPageFrame,
  MobileEditPageLayout,
  MobileEditPageLoading,
  MobileEditSaveButton,
  type MobileEditPageLayoutProps,
};
