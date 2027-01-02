'use client';

import type { Control } from 'react-hook-form';
import { Controller, useWatch } from 'react-hook-form';
import { FormFieldWrapper } from '@/components/auth/hub/FormFieldWrapper';
import { CharacterCountRow } from '@/components/mypage/CharacterCountRow';
import { ProfileBackgroundImageEditor } from '@/components/mypage/edit/ProfileBackgroundImageEditor';
import { EditSectionCard } from '@/components/mypage/edit/EditSectionCard';
import { ProfileImageEditor } from '@/components/mypage/edit/ProfileImageEditor';
import { ClubAvatar } from '@/components/ui/ClubAvatar';
import { Input } from '@/components/ui/Input';
import {
  MYPAGE_PROFILE_BIO_MAX_LENGTH,
  MYPAGE_PROFILE_NAME_MAX_LENGTH,
} from '@/constants/mypage/profile';
import type { EditProfileFormData } from '@/lib/schemas/editProfile';
import type { MyPageCurrentProfile, MyPageUsingProfileClub } from '@/types/mypage';

const PROFILE_INPUT_CLASS_NAME =
  'bg-container-neutral-alternative typo-body1 text-text-normal h-12 rounded-md p-300';

interface ProfileScopeCopy {
  scopeLabel: string;
  description: string;
}

/**
 * 프로필은 이 동아리에 적용되고, 같은 프로필을 쓰는 동아리가 있으면 그 동아리에도 함께 바뀐다.
 * 공유 동아리 목록을 아직 못 불러왔으면 이 동아리만 쓰는 것으로 보여 준다.
 */
function getProfileScopeCopy(
  clubId: string,
  clubName: string,
  sharedClubs: MyPageUsingProfileClub[],
): ProfileScopeCopy {
  const otherClubs = sharedClubs.filter((club) => club.clubId !== clubId);

  if (otherClubs.length === 0) {
    return {
      scopeLabel: `${clubName}에만 적용`,
      description: '이 동아리 멤버에게 보이는 사진, 배경, 이름, 소개글이에요.',
    };
  }

  const otherClubNames = otherClubs.map((club) => club.name);
  return {
    scopeLabel: `${[clubName, ...otherClubNames].join(' · ')}에 적용`,
    description: `여기서 고치면 ${otherClubNames.join(', ')} 프로필도 함께 바뀌어요.`,
  };
}

interface ProfileInfoSectionProps {
  control: Control<EditProfileFormData>;
  clubId: string;
  clubName: string;
  clubImageUrl?: string | null;
  profile: MyPageCurrentProfile;
  /** 이 프로필을 쓰는 동아리 (이 동아리 포함) */
  sharedClubs: MyPageUsingProfileClub[];
  onProfileImageChange: (file: File) => void;
  onProfileImageReset: () => void;
  onHeaderImageChange: (file: File) => void;
  onHeaderImageReset: () => void;
  className?: string;
}

function ProfileInfoSection({
  control,
  clubId,
  clubName,
  clubImageUrl,
  profile,
  sharedClubs,
  onProfileImageChange,
  onProfileImageReset,
  onHeaderImageChange,
  onHeaderImageReset,
  className,
}: ProfileInfoSectionProps) {
  const name = useWatch({ control, name: 'name' }) ?? '';
  const { scopeLabel, description } = getProfileScopeCopy(clubId, clubName, sharedClubs);

  return (
    <EditSectionCard
      title={`${clubName} 프로필`}
      scopeLabel={scopeLabel}
      scopeVariant="primary"
      description={description}
      leading={<ClubAvatar src={clubImageUrl} name={clubName} size={40} />}
      className={className}
    >
      <div className="flex flex-col gap-600">
        <div className="flex flex-col">
          <ProfileBackgroundImageEditor
            backgroundImageUrl={profile.headerImageUrl ?? undefined}
            onFileChange={onHeaderImageChange}
            onResetImage={onHeaderImageReset}
            // Figma는 1px 테두리를 이미지가 덮어 보이지 않는다. 테두리를 두면 높이가 132px가 된다.
            className="rounded-lg"
          />
          {/* 사진은 배경 왼쪽에서 20px, 배경 아래 끝과 40px 겹친다 (17012:108041) */}
          <div className="-mt-10 flex px-500">
            <ProfileImageEditor
              name={name || profile.name}
              profileImageUrl={profile.profileImageUrl ?? undefined}
              onFileChange={onProfileImageChange}
              onResetImage={onProfileImageReset}
              avatarSize={100}
            />
          </div>
        </div>

        <div className="flex flex-col gap-200">
          <ProfileTextField
            control={control}
            name="name"
            label="이름"
            placeholder="이름을 입력하세요"
            maxLength={MYPAGE_PROFILE_NAME_MAX_LENGTH}
          />
          <ProfileTextField
            control={control}
            name="bio"
            label="소개글"
            placeholder="소개글을 입력하세요 (선택)"
            maxLength={MYPAGE_PROFILE_BIO_MAX_LENGTH}
          />
        </div>
      </div>
    </EditSectionCard>
  );
}

interface ProfileTextFieldProps {
  control: Control<EditProfileFormData>;
  name: 'name' | 'bio';
  label: string;
  placeholder: string;
  maxLength: number;
}

function ProfileTextField({ control, name, label, placeholder, maxLength }: ProfileTextFieldProps) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <FormFieldWrapper label={label}>
          <div className="flex flex-col gap-100">
            <Input
              {...field}
              type="text"
              clearable
              value={field.value ?? ''}
              error={!!fieldState.error}
              maxLength={maxLength}
              placeholder={placeholder}
              aria-label={label}
              className={PROFILE_INPUT_CLASS_NAME}
            />
            <CharacterCountRow
              error={fieldState.error?.message}
              value={field.value ?? ''}
              maxLength={maxLength}
              className="pr-100"
            />
          </div>
        </FormFieldWrapper>
      )}
    />
  );
}

export { ProfileInfoSection, getProfileScopeCopy, type ProfileInfoSectionProps };
