'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { AlertDialog, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/Button';
import { MyPageBackButton } from '@/components/mypage/MyPageBackButton';
import { EditSectionCard } from '@/components/mypage/edit/EditSectionCard';
import { PersonalInfoFields } from '@/components/mypage/edit/PersonalInfoFields';
import { ProfileInfoSection } from '@/components/mypage/edit/ProfileInfoSection';
import { SchoolInfoFields } from '@/components/mypage/edit/SchoolInfoFields';
import { EditProfileSkeleton } from '@/components/mypage/skeleton/EditProfileSkeleton';
import { useMyInfoEdit } from '@/hooks/mypage/useMyInfoEdit';
import { useNavigationGuard } from '@/hooks/useNavigationGuard';
import { useMyPageQueries, useMyProfilesQuery } from '@/hooks/queries/mypage/useMyPageQueries';
import { toProfileEditEntryPoint } from '@/lib/analytics/profileEditEvents';
import { cn } from '@/lib/cn';

const FALLBACK_CLUB_NAME = '이 동아리';

interface EditProfileContentProps extends React.HTMLAttributes<HTMLDivElement> {
  schools: string[];
  majors: string[];
}

/**
 * '내 정보 수정' 통합 화면(B안, WTH-126).
 * 이 동아리 프로필(배경·사진·이름·소개글)과 모든 동아리에 적용되는 개인정보를 한 폼에서 고친다.
 */
function EditProfileContent({ className, schools, majors, ...props }: EditProfileContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { clubId } = useParams<{ clubId: string }>();
  const { summaryQuery, me, currentProfile, clubs } = useMyPageQueries(clubId);
  const { data: allProfiles = [] } = useMyProfilesQuery();

  const club = clubs.find((item) => item.id === clubId);
  const clubName = club?.name ?? FALLBACK_CLUB_NAME;
  const sharedClubs =
    allProfiles.find((profile) => profile.profileId === currentProfile?.profileId)?.clubs ?? [];

  const {
    control,
    submit,
    isSaving,
    hasChanges,
    canSubmit,
    setProfileImageFile,
    setHeaderImageFile,
    resetProfileImage,
    resetHeaderImage,
  } = useMyInfoEdit({
    clubId,
    me,
    profile: currentProfile,
    entryPoint: toProfileEditEntryPoint(searchParams.get('from')),
    onSaved: () => {
      allowNavigation();
      router.push(`/${clubId}/mypage`);
    },
  });

  const { open, onConfirm, onCancel, allowNavigation } = useNavigationGuard({
    enabled: hasChanges,
  });

  if (summaryQuery.isPending || !me) {
    return <EditProfileSkeleton className={className} {...props} />;
  }

  const submitLabel = isSaving ? '수정 중...' : '수정 완료';

  return (
    <>
      <div
        className={cn(
          'tablet:gap-400 tablet:pb-0 flex min-w-0 flex-1 flex-col gap-300 pb-[140px]',
          className,
        )}
        {...props}
      >
        <div className="tablet:gap-1 tablet:py-0 flex items-center py-300">
          <MyPageBackButton onClick={() => router.back()} />
          <h1 className="tablet:typo-h3 typo-sub1 text-text-normal">내 정보 수정</h1>
        </div>

        <form onSubmit={submit} noValidate className="flex flex-col gap-600">
          {currentProfile && (
            <ProfileInfoSection
              control={control}
              clubId={clubId}
              clubName={clubName}
              clubImageUrl={club?.profileImageUrl}
              profile={currentProfile}
              sharedClubs={sharedClubs}
              onProfileImageChange={setProfileImageFile}
              onProfileImageReset={() => {
                void resetProfileImage();
              }}
              onHeaderImageChange={setHeaderImageFile}
              onHeaderImageReset={() => {
                void resetHeaderImage();
              }}
            />
          )}

          <EditSectionCard
            title="개인정보"
            scopeLabel="모든 동아리에 적용"
            description="가입한 모든 동아리에 똑같이 적용돼요."
            className="gap-600"
          >
            <div className="flex flex-col gap-650">
              <PersonalInfoFields control={control} />
              <SchoolInfoFields control={control} schools={schools} majors={majors} />
            </div>
          </EditSectionCard>

          <Button
            type="submit"
            size="lg"
            disabled={!canSubmit}
            className="tablet:flex mt-300 hidden w-full"
          >
            {submitLabel}
          </Button>
        </form>
      </div>
      <div className="tablet:hidden fixed inset-x-0 bottom-12 z-20 px-450">
        <Button
          type="button"
          size="lg"
          disabled={!canSubmit}
          className="w-full"
          onClick={() => {
            void submit();
          }}
        >
          {submitLabel}
        </Button>
      </div>
      <AlertDialog
        status="danger"
        open={open}
        onOpenChange={(isOpen) => !isOpen && onCancel()}
        title="변경 사항이 저장되지 않았어요"
        description={'지금 취소하면 수정 중인 내용이 사라집니다.\n계속하시겠어요?'}
      >
        <AlertDialogAction onClick={onConfirm}>취소하기</AlertDialogAction>
        <AlertDialogCancel>계속 수정</AlertDialogCancel>
      </AlertDialog>
    </>
  );
}

export { EditProfileContent, type EditProfileContentProps };
