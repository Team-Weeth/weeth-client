'use client';

import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { editProfileSchema, type EditProfileFormData } from '@/lib/schemas/editProfile';

interface EditProfileFormValuesSource {
  profileId?: number;
  name: string;
  description?: string;
  bio?: string | null;
}

/** 프로필 수정 폼의 보존 이름. 수정 모달을 다시 여는 화면과 공유 */
function getEditProfileDraftForm(profileId?: number) {
  return `profile-edit:${profileId}`;
}

function useEditProfileForm(profile: EditProfileFormValuesSource | null, enabled = true) {
  const editProfileFormSchema = editProfileSchema.pick({ name: true, bio: true });

  const form = useForm<Pick<EditProfileFormData, 'name' | 'bio'>>({
    resolver: zodResolver(editProfileFormSchema),
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      name: profile?.name ?? '',
      bio: profile?.description ?? profile?.bio ?? '',
    },
  });

  const {
    control,
    reset,
    trigger,
    formState: { isDirty },
  } = form;
  const [name = '', bio = ''] = useWatch({ control, name: ['name', 'bio'] });

  useEffect(() => {
    if (!enabled || !profile) return;

    reset({
      name: profile.name,
      bio: profile.description ?? profile.bio ?? '',
    });
  }, [enabled, profile, reset]);

  useFormDraft({
    form: getEditProfileDraftForm(profile?.profileId),
    enabled: enabled && !!profile,
    value: isDirty ? { name, bio } : null,
    onRestore: (draft) => {
      reset(draft, { keepDefaultValues: true });
      void trigger();
    },
  });

  const resetToProfile = () => {
    if (!profile) return;

    reset({
      name: profile.name,
      bio: profile.description ?? profile.bio ?? '',
    });
  };

  return {
    ...form,
    name,
    resetToProfile,
  };
}

export { getEditProfileDraftForm, useEditProfileForm, type EditProfileFormValuesSource };
