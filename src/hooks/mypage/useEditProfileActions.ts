'use client';

import { useState } from 'react';
import {
  useDeleteMultiProfileHeaderImageMutation,
  useDeleteMultiProfileMutation,
  useDeleteMultiProfileProfileImageMutation,
  useUpdateMultiProfileMutation,
} from '@/hooks/mutations/mypage/useMultiProfileMutations';
import { useProfileEditTracking } from '@/hooks/mypage/useProfileEditTracking';
import type { ProfileEditEntryPoint, ProfileEditScreen } from '@/lib/analytics/profileEditEvents';
import type { EditProfileFormData } from '@/lib/schemas/editProfile';
import { toastError, toastSuccess } from '@/stores/useToastStore';
import type { MyPageUsingProfile } from '@/types/mypage';
import { getApiErrorMessage } from '@/utils/shared';

interface UseEditProfileActionsParams {
  profile: MyPageUsingProfile | null;
  getValues: () => Pick<EditProfileFormData, 'name' | 'bio'>;
  resetToProfile: () => void;
  clubId: string;
  screen: ProfileEditScreen;
  entryPoint: ProfileEditEntryPoint;
  /** 수정 화면이 열려 있는지 */
  isOpen: boolean;
  /** 입력 중인 이름 */
  name: string;
  /** 이름·소개글을 고쳤는지 */
  isFormDirty: boolean;
  onClose: () => void;
  onBeforeOpenDeleteDialog?: () => void;
}

function useEditProfileActions({
  profile,
  getValues,
  resetToProfile,
  clubId,
  screen,
  entryPoint,
  isOpen,
  name: currentName,
  isFormDirty,
  onClose,
  onBeforeOpenDeleteDialog,
}: UseEditProfileActionsParams) {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [headerImageFile, setHeaderImageFile] = useState<File | null>(null);
  const deleteMultiProfileMutation = useDeleteMultiProfileMutation();
  const updateMultiProfileMutation = useUpdateMultiProfileMutation();
  const deleteProfileImageMutation = useDeleteMultiProfileProfileImageMutation();
  const deleteHeaderImageMutation = useDeleteMultiProfileHeaderImageMutation();

  const { leave, startRequest } = useProfileEditTracking({
    clubId,
    screen,
    entryPoint,
    // 모달은 삭제 확인 창을 띄우며 닫히므로 확인 창이 떠 있는 동안도 수정 중으로 유지
    active: !!profile && (isOpen || isDeleteDialogOpen),
    savedName: profile?.name ?? '',
    name: currentName,
    hasChanges: isFormDirty || !!profileImageFile || !!headerImageFile,
  });

  const handleClose = () => {
    // 폼을 되돌리면 고치던 중이었는지 알 수 없으므로 먼저 전송
    leave();
    resetToProfile();
    setProfileImageFile(null);
    setHeaderImageFile(null);
    setIsDeleteDialogOpen(false);
    onClose();
  };

  const handleOpenDeleteDialog = () => {
    onBeforeOpenDeleteDialog?.();
    setIsDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!profile) return;

    const request = startRequest();
    try {
      await deleteMultiProfileMutation.mutateAsync(profile.profileId);
      request.deleted();
      toastSuccess('프로필이 삭제되었습니다.');
      setIsDeleteDialogOpen(false);
      handleClose();
    } catch (error) {
      request.failed();
      toastError(getApiErrorMessage(error) ?? '프로필 삭제에 실패했습니다.');
    }
  };

  const handleSubmit = async () => {
    if (!profile) return;

    const request = startRequest();
    try {
      const { name, bio } = getValues();

      await updateMultiProfileMutation.mutateAsync({
        profileId: profile.profileId,
        name: name.trim(),
        bio: bio.trim(),
        profileImageFile,
        headerImageFile,
      });
      request.saved({ bioAdded: !profile.bio?.trim() && !!bio.trim() });
      toastSuccess('프로필이 수정되었습니다.');
      handleClose();
    } catch (error) {
      request.failed();
      toastError(getApiErrorMessage(error) ?? '프로필 수정에 실패했습니다.');
    }
  };

  const handleProfileImageReset = async () => {
    if (!profile) return;

    try {
      setProfileImageFile(null);
      await deleteProfileImageMutation.mutateAsync({ profileId: profile.profileId });
      toastSuccess('프로필 사진이 삭제되었습니다.');
    } catch (error) {
      toastError(getApiErrorMessage(error) ?? '프로필 사진 삭제에 실패했습니다.');
    }
  };

  const handleHeaderImageReset = async () => {
    if (!profile) return;

    try {
      setHeaderImageFile(null);
      await deleteHeaderImageMutation.mutateAsync({ profileId: profile.profileId });
      toastSuccess('배경 사진이 삭제되었습니다.');
    } catch (error) {
      toastError(getApiErrorMessage(error) ?? '배경 사진 삭제에 실패했습니다.');
    }
  };

  return {
    isDeleteDialogOpen,
    setIsDeleteDialogOpen,
    profileImageFile,
    setProfileImageFile,
    headerImageFile,
    setHeaderImageFile,
    isSubmitting: updateMultiProfileMutation.isPending,
    isDeleting: deleteMultiProfileMutation.isPending,
    handleClose,
    handleOpenDeleteDialog,
    handleDelete,
    handleSubmit,
    handleProfileImageReset,
    handleHeaderImageReset,
  };
}

export { useEditProfileActions, type UseEditProfileActionsParams };
