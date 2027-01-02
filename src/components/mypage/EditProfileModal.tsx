'use client';

import DeleteIcon from '@/assets/icons/delete.svg';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/Icon';
import { useEditProfileActions, useEditProfileForm } from '@/hooks/mypage';
import type { MyPageUsingProfile } from '@/types/mypage';
import { DeleteProfileDialog } from './DeleteProfileDialog';
import { EditProfileFormContent } from './EditProfileFormContent';

interface EditProfileModalProps {
  open: boolean;
  clubId: string;
  profile: MyPageUsingProfile;
  onOpenChange: (open: boolean) => void;
}

function EditProfileModal({ open, clubId, profile, onOpenChange }: EditProfileModalProps) {
  const {
    control,
    getValues,
    resetToProfile,
    name,
    formState: { errors, isDirty },
  } = useEditProfileForm(profile, open);
  const {
    isDeleteDialogOpen,
    setIsDeleteDialogOpen,
    setProfileImageFile,
    setHeaderImageFile,
    isSubmitting,
    isDeleting,
    handleClose,
    handleOpenDeleteDialog,
    handleDelete,
    handleSubmit,
    handleProfileImageReset,
    handleHeaderImageReset,
  } = useEditProfileActions({
    profile,
    getValues,
    resetToProfile,
    clubId,
    screen: 'profile_modal',
    entryPoint: 'profile_management',
    isOpen: open,
    name,
    isFormDirty: isDirty,
    onClose: () => onOpenChange(false),
    onBeforeOpenDeleteDialog: () => onOpenChange(false),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) handleClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="bg-background w-[400px] max-w-[calc(100%-2rem)] rounded-xl p-400"
      >
        <div className="flex items-start justify-between pb-400">
          <DialogTitle className="typo-sub1 text-text-strong">프로필 수정</DialogTitle>
          <button
            type="button"
            onClick={handleClose}
            className="text-icon-normal cursor-pointer p-1"
            aria-label="프로필 수정 닫기"
          >
            <Icon src={DeleteIcon} size={24} />
          </button>
        </div>

        <EditProfileFormContent
          control={control}
          errors={errors}
          fallbackName={profile.name}
          profileImageUrl={profile.profileImageUrl ?? undefined}
          headerImageUrl={profile.headerImageUrl ?? undefined}
          onProfileImageChange={setProfileImageFile}
          onProfileImageReset={() => {
            void handleProfileImageReset();
          }}
          onHeaderImageChange={setHeaderImageFile}
          onHeaderImageReset={() => {
            void handleHeaderImageReset();
          }}
        />

        <Button
          variant="secondary"
          size="lg"
          className="text-state-error mt-8"
          disabled={isDeleting}
          onClick={handleOpenDeleteDialog}
        >
          {isDeleting ? '삭제 중...' : '프로필 삭제하기'}
        </Button>

        <div className="mt-4 flex gap-200">
          <Button variant="secondary" size="lg" className="flex-1" onClick={handleClose}>
            취소
          </Button>
          <Button
            variant="primary"
            size="lg"
            className="flex-1"
            disabled={!name.trim() || isSubmitting}
            onClick={() => {
              void handleSubmit();
            }}
          >
            {isSubmitting ? '수정 중...' : '완료'}
          </Button>
        </div>
      </DialogContent>

      <DeleteProfileDialog
        open={isDeleteDialogOpen}
        onOpenChange={(isOpen) => {
          setIsDeleteDialogOpen(isOpen);
          if (isOpen) return;
          // 수정 창은 이미 닫혔으므로 고른 사진이 다음 수정에 남지 않게 비움
          setProfileImageFile(null);
          setHeaderImageFile(null);
        }}
        onDelete={handleDelete}
        isDeleting={isDeleting}
      />
    </Dialog>
  );
}

export { EditProfileModal, type EditProfileModalProps };
