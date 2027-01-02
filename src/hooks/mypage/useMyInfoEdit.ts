'use client';

import { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useDeleteMultiProfileHeaderImageMutation,
  useDeleteMultiProfileProfileImageMutation,
  useUpdateMultiProfileMutation,
} from '@/hooks/mutations/mypage/useMultiProfileMutations';
import { useUpdateProfileMutation } from '@/hooks/mutations/useUpdateProfileMutation';
import {
  trackProfileEditExit,
  trackProfileEditOpen,
  trackProfileEditSave,
  type ProfileEditEntryPoint,
  type ProfileEditScreen,
} from '@/lib/analytics/profileEditEvents';
import { createEditProfileSchema, type EditProfileFormData } from '@/lib/schemas/editProfile';
import { toastError, toastSuccess } from '@/stores/useToastStore';
import { formatPhone } from '@/utils/shared/formatPhone';
import { getApiErrorMessage } from '@/utils/shared/getApiErrorCode';
import type { MyPageCurrentProfile, MyPageSummaryUser } from '@/types/mypage';

const SCREEN: ProfileEditScreen = 'my_info_edit';

const PROFILE_FIELDS = ['name', 'bio'] as const;
const PERSONAL_FIELDS = [
  'phone',
  'email',
  'school',
  'department',
  'studentId',
  'telPublic',
  'emailPublic',
  'studentInfoPublic',
] as const;
const REQUIRED_PERSONAL_FIELDS = ['phone', 'email', 'school', 'department', 'studentId'] as const;

type EditSection = 'personal' | 'profile';

const SECTION_LABEL: Record<EditSection, { name: string; topic: string; object: string }> = {
  personal: { name: '개인정보', topic: '개인정보는', object: '개인정보를' },
  profile: { name: '프로필', topic: '프로필은', object: '프로필을' },
};

const EMPTY_VALUES: EditProfileFormData = {
  name: '',
  bio: '',
  phone: '',
  email: '',
  school: '',
  department: '',
  studentId: '',
  telPublic: true,
  emailPublic: true,
  studentInfoPublic: true,
};

function toFormValues(
  me: MyPageSummaryUser,
  profile: MyPageCurrentProfile | null,
): EditProfileFormData {
  return {
    name: profile?.name ?? '',
    bio: profile?.bio ?? '',
    phone: me.tel ? formatPhone(me.tel) : '',
    email: me.email ?? '',
    school: me.school ?? '',
    department: me.department ?? '',
    studentId: me.studentId ?? '',
    telPublic: me.telPublic,
    emailPublic: me.emailPublic,
    studentInfoPublic: me.studentInfoPublic,
  };
}

function isBlank(value: string | undefined) {
  return !value?.trim();
}

function countEmptyPersonalFields(values: Partial<EditProfileFormData>) {
  return REQUIRED_PERSONAL_FIELDS.filter((field) => isBlank(values[field])).length;
}

/** 저장을 막는 빈 필수 항목 수. 프로필이 있으면 프로필 이름도 필수다. */
function countEmptyRequiredFields(values: Partial<EditProfileFormData>, hasProfile: boolean) {
  return countEmptyPersonalFields(values) + (hasProfile && isBlank(values.name) ? 1 : 0);
}

interface SaveFailure {
  section: EditSection;
  error: unknown;
}

function getSaveFailureMessage(failures: SaveFailure[], attemptedSections: EditSection[]) {
  if (failures.length === 1 && attemptedSections.length === 2) {
    const failed = failures[0].section;
    const saved = failed === 'personal' ? 'profile' : 'personal';
    return `${SECTION_LABEL[saved].topic} 저장했지만 ${SECTION_LABEL[failed].object} 저장하지 못했어요. 다시 시도해 주세요.`;
  }

  const apiMessage = getApiErrorMessage(failures[0].error);
  if (apiMessage) return apiMessage;
  return failures.length === 1
    ? `${SECTION_LABEL[failures[0].section].name} 수정에 실패했습니다.`
    : '내 정보 수정에 실패했습니다.';
}

interface UseMyInfoEditParams {
  clubId: string;
  me: MyPageSummaryUser | undefined;
  /** 이 동아리에서 쓰는 프로필. 없으면 개인정보만 수정한다. */
  profile: MyPageCurrentProfile | null;
  entryPoint: ProfileEditEntryPoint;
  /** 고친 내용을 모두 저장했을 때 */
  onSaved: () => void;
}

/**
 * '내 정보 수정' 통합 화면(B안)의 폼과 저장.
 *
 * 저장 버튼은 하나지만 API는 개인정보(PATCH /users)와 프로필(PATCH /users/me/profiles/{id})로
 * 나뉜다. 바뀐 쪽만 개인정보 → 프로필 순서로 저장하고, 한쪽이 실패하면 성공한 쪽은 그대로 두고
 * 실패한 쪽만 고친 상태로 남긴다. 다시 저장하면 남은 쪽만 보낸다.
 */
function useMyInfoEdit({ clubId, me, profile, entryPoint, onSaved }: UseMyInfoEditParams) {
  const hasProfile = profile !== null;
  const form = useForm<EditProfileFormData>({
    resolver: zodResolver(createEditProfileSchema({ requireProfileName: hasProfile })),
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: EMPTY_VALUES,
  });
  const { control, reset, resetField, trigger, getValues } = form;
  const { dirtyFields, isValid } = form.formState;
  const values = useWatch({ control });

  const [profileImageFile, setProfileImageFile] = useState<File | null>(null);
  const [headerImageFile, setHeaderImageFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const updateUserMutation = useUpdateProfileMutation();
  const updateProfileMutation = useUpdateMultiProfileMutation();
  const deleteProfileImageMutation = useDeleteMultiProfileProfileImageMutation();
  const deleteHeaderImageMutation = useDeleteMultiProfileHeaderImageMutation();

  const isPersonalDirty = PERSONAL_FIELDS.some((field) => dirtyFields[field]);
  const isProfileDirty =
    hasProfile &&
    (PROFILE_FIELDS.some((field) => dirtyFields[field]) || !!profileImageFile || !!headerImageFile);
  const hasChanges = isPersonalDirty || isProfileDirty;

  /** 화면을 연 시점의 값. 데이터가 다시 불러와져도 고치던 내용을 덮어쓰지 않도록 한 번만 채운다. */
  const initialValuesRef = useRef<EditProfileFormData | null>(null);
  const savedSectionsRef = useRef<Record<EditSection, boolean>>({
    personal: false,
    profile: false,
  });
  const isCompletedRef = useRef(false);
  const exitSentRef = useRef(false);
  const exitSnapshotRef = useRef({ wasEditing: false, emptyRequiredCount: 0 });

  useEffect(() => {
    if (!me || initialValuesRef.current) return;

    const initialValues = toFormValues(me, profile);
    initialValuesRef.current = initialValues;
    reset(initialValues);
    // 이름 제한을 30자에서 20자로 줄여 기존 긴 이름이 저장을 막을 수 있으므로 처음부터 오류 표시
    void trigger([...REQUIRED_PERSONAL_FIELDS, ...(profile ? (['name'] as const) : [])]);

    trackProfileEditOpen({
      clubId,
      screen: SCREEN,
      entryPoint,
      personalInfoIncomplete: countEmptyPersonalFields(initialValues) > 0,
      emptyRequiredCount: countEmptyRequiredFields(initialValues, profile !== null),
    });
  }, [clubId, entryPoint, me, profile, reset, trigger]);

  useEffect(() => {
    exitSnapshotRef.current = {
      wasEditing: hasChanges,
      emptyRequiredCount: countEmptyRequiredFields(values, hasProfile),
    };
  });

  // 저장하지 않고 화면을 벗어나면(다른 화면 이동·뒤로가기·탭 닫기) 한 번 남긴다.
  useEffect(() => {
    exitSentRef.current = false;

    const sendExit = () => {
      if (!initialValuesRef.current || isCompletedRef.current || exitSentRef.current) return;
      exitSentRef.current = true;
      trackProfileEditExit({ clubId, screen: SCREEN, ...exitSnapshotRef.current });
    };

    window.addEventListener('pagehide', sendExit);
    return () => {
      window.removeEventListener('pagehide', sendExit);
      sendExit();
    };
  }, [clubId]);

  const markSectionSaved = (
    section: EditSection,
    savedValues: Partial<EditProfileFormData>,
    fields: readonly (keyof EditProfileFormData)[],
  ) => {
    fields.forEach((field) => {
      resetField(field, { defaultValue: savedValues[field] });
    });
    savedSectionsRef.current[section] = true;
  };

  const save = async (data: EditProfileFormData) => {
    const attemptedSections: EditSection[] = [];
    if (isPersonalDirty) attemptedSections.push('personal');
    if (isProfileDirty && profile) attemptedSections.push('profile');
    if (attemptedSections.length === 0) return;

    setIsSaving(true);
    const failures: SaveFailure[] = [];

    if (attemptedSections.includes('personal')) {
      try {
        await updateUserMutation.mutateAsync({
          clubId,
          user: {
            // 사용자 이름은 이 화면에서 고치지 않는다. 비어 있으면 프로필 이름으로 채운다.
            name: me?.name || data.name.trim(),
            email: data.email,
            studentId: data.studentId,
            tel: data.phone.replace(/-/g, ''),
            school: data.school,
            department: data.department,
            telPublic: data.telPublic,
            emailPublic: data.emailPublic,
            studentInfoPublic: data.studentInfoPublic,
          },
        });
        markSectionSaved('personal', data, PERSONAL_FIELDS);
      } catch (error) {
        failures.push({ section: 'personal', error });
      }
    }

    if (profile && attemptedSections.includes('profile')) {
      const name = data.name.trim();
      const bio = data.bio.trim();

      try {
        await updateProfileMutation.mutateAsync({
          profileId: profile.profileId,
          name,
          bio,
          profileImageFile,
          headerImageFile,
        });
        markSectionSaved('profile', { name, bio }, PROFILE_FIELDS);
        setProfileImageFile(null);
        setHeaderImageFile(null);
      } catch (error) {
        failures.push({ section: 'profile', error });
      }
    }

    setIsSaving(false);

    if (failures.length > 0) {
      toastError(getSaveFailureMessage(failures, attemptedSections));
      return;
    }

    const initialBio = initialValuesRef.current?.bio ?? '';
    const savedSections = savedSectionsRef.current;
    trackProfileEditSave({
      clubId,
      screen: SCREEN,
      profileChanged: savedSections.profile,
      personalInfoChanged: savedSections.personal,
      bioAdded: savedSections.profile && isBlank(initialBio) && !isBlank(getValues('bio')),
    });
    isCompletedRef.current = true;
    toastSuccess('내 정보가 수정되었습니다.');
    onSaved();
  };

  const resetProfileImage = async () => {
    if (!profile) return;

    try {
      setProfileImageFile(null);
      await deleteProfileImageMutation.mutateAsync({ profileId: profile.profileId });
      toastSuccess('프로필 사진이 삭제되었습니다.');
    } catch (error) {
      toastError(getApiErrorMessage(error) ?? '프로필 사진 삭제에 실패했습니다.');
    }
  };

  const resetHeaderImage = async () => {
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
    control,
    // handleSubmit을 렌더 중에 만들면 save가 읽는 ref를 렌더 중 접근으로 본다. 호출 시점에 감싼다.
    submit: (event?: React.BaseSyntheticEvent) => form.handleSubmit(save)(event),
    isValid,
    isSaving,
    hasChanges,
    canSubmit: isValid && hasChanges && !isSaving,
    setProfileImageFile,
    setHeaderImageFile,
    resetProfileImage,
    resetHeaderImage,
  };
}

export { useMyInfoEdit, countEmptyRequiredFields, type UseMyInfoEditParams };
