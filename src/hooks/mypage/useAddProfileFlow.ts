'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { editProfileSchema, type EditProfileFormData } from '@/lib/schemas/editProfile';

/** 프로필 추가 폼의 보존 이름. 추가 모달을 다시 여는 화면과 공유 */
const ADD_PROFILE_DRAFT_FORM = 'profile-add';
/** 튜토리얼에서 여는 폼의 보존 이름. 같은 경로에 일반 추가 폼이 함께 떠 있을 수 있어 분리 */
const TUTORIAL_PROFILE_DRAFT_FORM = 'profile-add-tutorial';

interface UseAddProfileFlowOptions {
  draftForm?: string;
  initialSelectedClubIds?: string[];
  /** 폼이 열려 있는지 여부. 닫힌 모달에서 입력값을 복원하지 않기 위함 */
  isOpen?: boolean;
}

function useAddProfileFlow(availableClubIds: string[] = [], options?: UseAddProfileFlowOptions) {
  const [step, setStep] = useState(1);
  const initialSelectedClubIds = options?.initialSelectedClubIds ?? [];
  const [selectedClubIdsState, setSelectedClubIds] = useState<string[]>(initialSelectedClubIds);
  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [headerImageFile, setHeaderImageFile] = useState<File | null>(null);
  const stepOneSchema = editProfileSchema.pick({ name: true, bio: true });

  const {
    control,
    getValues,
    reset,
    trigger,
    formState: { errors },
  } = useForm<Pick<EditProfileFormData, 'name' | 'bio'>>({
    resolver: zodResolver(stepOneSchema),
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      name: '',
      bio: '',
    },
  });

  const selectedClubIds =
    selectedClubIdsState.length > 0
      ? selectedClubIdsState.filter((id) => availableClubIds.includes(id))
      : availableClubIds;

  const [name = '', bio = ''] = useWatch({ control, name: ['name', 'bio'] });
  const hasChanges =
    name !== '' || bio !== '' || selectedClubIdsState.join() !== initialSelectedClubIds.join();

  useFormDraft({
    form: options?.draftForm ?? ADD_PROFILE_DRAFT_FORM,
    enabled: options?.isOpen ?? true,
    value: hasChanges ? { name, bio, step, selectedClubIds: selectedClubIdsState } : null,
    onRestore: (draft) => {
      reset({ name: draft.name, bio: draft.bio }, { keepDefaultValues: true });
      setStep(draft.step);
      setSelectedClubIds(draft.selectedClubIds);
    },
  });

  const resetFlow = () => {
    setStep(1);
    reset({ name: '', bio: '' });
    setSelectedClubIds(initialSelectedClubIds);
    setProfileImageFile(null);
    setHeaderImageFile(null);
  };

  const handleToggleClub = (clubId: string) => {
    setSelectedClubIds((prev) => {
      const current =
        prev.length > 0 ? prev.filter((id) => availableClubIds.includes(id)) : availableClubIds;
      return current.includes(clubId)
        ? current.filter((id) => id !== clubId)
        : [...current, clubId];
    });
  };

  const handleNext = async () => {
    const isValid = await trigger();
    if (!isValid) return false;
    setStep(2);
    return true;
  };

  return {
    step,
    setStep,
    selectedClubIds,
    profileImageFile,
    headerImageFile,
    control,
    errors,
    getValues,
    resetFlow,
    handleToggleClub,
    handleNext,
    setProfileImageFile,
    setHeaderImageFile,
  };
}

export { ADD_PROFILE_DRAFT_FORM, TUTORIAL_PROFILE_DRAFT_FORM, useAddProfileFlow };
