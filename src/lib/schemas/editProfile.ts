import { z } from 'zod';
import {
  MYPAGE_PROFILE_BIO_MAX_LENGTH,
  MYPAGE_PROFILE_NAME_MAX_LENGTH,
} from '@/constants/mypage/profile';

interface EditProfileSchemaOptions {
  /** 프로필이 없는 동아리에서는 프로필 이름을 받지 않으므로 필수 검사를 끈다. */
  requireProfileName?: boolean;
}

export const createEditProfileSchema = ({
  requireProfileName = true,
}: EditProfileSchemaOptions = {}) =>
  z.object({
    name: requireProfileName
      ? z
          .string()
          .trim()
          .min(1, '이름을 입력해주세요')
          .max(
            MYPAGE_PROFILE_NAME_MAX_LENGTH,
            `${MYPAGE_PROFILE_NAME_MAX_LENGTH}자 이내로 입력해주세요`,
          )
      : z.string(),
    bio: z
      .string()
      .max(MYPAGE_PROFILE_BIO_MAX_LENGTH, `${MYPAGE_PROFILE_BIO_MAX_LENGTH}자 이내로 입력해주세요`),
    phone: z
      .string()
      .min(1, '연락처를 입력해주세요')
      .regex(/^\d{2,3}-\d{3,4}-\d{4}$/, '올바른 전화번호 형식이 아닙니다'),
    email: z
      .string()
      .min(1, '이메일을 입력해주세요')
      .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), '올바른 이메일 형식이 아닙니다'),
    school: z.string().min(1, '학교를 선택해주세요'),
    department: z.string().min(1, '학과를 선택해주세요'),
    studentId: z
      .string()
      .min(6, '학번 전체를 입력해주세요')
      .max(20, '학번은 20자 이내로 입력해주세요')
      .regex(/^\d+$/, '학번은 숫자만 입력 가능합니다'),
    telPublic: z.boolean(),
    emailPublic: z.boolean(),
    studentInfoPublic: z.boolean(),
  });

export const editProfileSchema = createEditProfileSchema();

export type EditProfileFormData = z.infer<typeof editProfileSchema>;
