'use client';

import { useEffect, useRef, useState } from 'react';
import SendIcon from '@/assets/icons/send.svg';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Textarea } from '@/components/ui/Textarea';
import { AttachButton } from '@/components/board/AttachButton';
import { FileList } from '@/components/board/FileList';
import { ImageList } from '@/components/board/ImageList/ImageList';
import { useCommentFileUpload } from '@/hooks/useCommentFileUpload';
import { useCommentDraftContext, type CommentDraftTarget } from '@/hooks/board/useCommentDrafts';
import { cn } from '@/lib/cn';
import type { CreatePostFile, DisplayFile } from '@/types/file';

interface CommentInputProps {
  className?: string;
  placeholder?: string;
  defaultValue?: string;
  onSubmit?: (value: string, files: CreatePostFile[]) => Promise<boolean> | boolean;
  /** 제출 성공 후 입력창이 아직 화면에 있을 때만 호출. 폼 닫기 등 뒷정리 용도 */
  onSubmitSuccess?: () => void;
  onCancel?: () => void;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  /** 입력값을 보존할 입력창 구분값 */
  draftTarget?: CommentDraftTarget;
  existingImageFiles?: DisplayFile[];
  existingNonImageFiles?: DisplayFile[];
  onRemoveExistingFile?: (id: string | number) => void;
}

function CommentInput({
  className,
  placeholder = '댓글을 입력하세요',
  defaultValue = '',
  onSubmit,
  onSubmitSuccess,
  onCancel,
  onValueChange,
  disabled = false,
  draftTarget,
  existingImageFiles,
  existingNonImageFiles,
  onRemoveExistingFile,
}: CommentInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const draftContext = useCommentDraftContext();
  const [value, setValue] = useState(defaultValue);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isMountedRef = useRef(false);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const cannotSubmit = disabled || isSubmitting || !value.trim();

  const {
    fileInputRef,
    files: { imageFiles, nonImageFiles, handleRemoveFile },
    handlers: { handleInputChange },
    picker: { openFilePicker },
    clearFiles,
    getUploadedFiles,
  } = useCommentFileUpload();

  const handleChange = (newValue: string) => {
    setValue(newValue);
    onValueChange?.(newValue);
    if (draftTarget) draftContext?.save(draftTarget, newValue);
  };

  const isDraftReady = draftContext?.isReady ?? false;
  useEffect(() => {
    if (!isDraftReady || !draftTarget) return;
    const draft = draftContext?.consume(draftTarget);
    if (draft) handleChange(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 복원 값이 준비된 시점에 1회만 실행
  }, [isDraftReady, draftTarget]);

  const handleSubmit = async () => {
    const trimmed = value.trim();
    if (!trimmed || !onSubmit || isSubmitting) return;
    const files = getUploadedFiles();
    setIsSubmitting(true);
    try {
      const ok = await onSubmit(trimmed, files);
      // 입력창이 닫혔어도 이미 저장된 내용이 다시 복원되지 않도록 보존본은 항상 정리
      if (ok !== false && draftTarget) draftContext?.clearSubmitted(draftTarget, value);
      // 응답을 기다리는 동안 닫힌 입력창이면, 그 사이 새로 연 폼을 닫거나 초안을 지우지 않도록 생략
      if (ok !== false && isMountedRef.current) {
        handleChange('');
        clearFiles();
        onSubmitSuccess?.();
      }
    } catch {
      // 실패 시 초안 유지
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={cn('flex flex-col gap-200', className)}>
      {existingImageFiles && existingImageFiles.length > 0 && (
        <ImageList
          files={existingImageFiles}
          size="compact"
          removable
          onRemove={(id) => onRemoveExistingFile?.(id)}
        />
      )}
      {existingNonImageFiles && existingNonImageFiles.length > 0 && (
        <FileList
          files={existingNonImageFiles}
          editable
          onRemove={(id) => onRemoveExistingFile?.(id)}
        />
      )}
      {imageFiles.length > 0 && (
        <ImageList files={imageFiles} size="compact" removable onRemove={handleRemoveFile} />
      )}
      {nonImageFiles.length > 0 && (
        <FileList files={nonImageFiles} editable onRemove={handleRemoveFile} />
      )}

      <div className="bg-container-neutral-alternative flex items-start gap-[10px] rounded-lg p-[10px]">
        <input
          ref={fileInputRef}
          type="file"
          disabled={disabled || isSubmitting}
          className="hidden"
          onChange={handleInputChange}
          aria-hidden="true"
        />
        <AttachButton
          disabled={disabled || isSubmitting}
          // 등록 중 잠깐 비활성화될 때 배경색이 깜빡이지 않도록 기본 색 유지
          className={cn(isSubmitting && !disabled && 'disabled:bg-button-neutral')}
          onOpenFilePicker={openFilePicker}
          onChange={handleInputChange}
        />
        <div className="min-w-0 flex-1">
          <Textarea
            ref={textareaRef}
            autoGrow
            clearable
            rows={1}
            maxLength={300}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            placeholder={placeholder}
            disabled={disabled}
            // disabled는 색이 바뀌고 포커스를 잃어 깜빡이므로 등록 중에는 읽기 전용으로만 잠금
            readOnly={isSubmitting}
            wrapperClassName="bg-container-neutral min-h-800 rounded-lg px-300 py-200"
          />
          <p className="typo-caption2 text-text-alternative mt-100 text-right">
            {value.length}/300
          </p>
        </div>

        {!onCancel && (
          <Button
            type="button"
            variant="secondary"
            size="icon-md"
            className="shrink-0"
            onClick={handleSubmit}
            disabled={cannotSubmit}
            aria-label="댓글 전송"
          >
            <Icon
              src={SendIcon}
              size={20}
              className={cannotSubmit ? 'text-icon-disabled' : 'text-icon-normal'}
            />
          </Button>
        )}
      </div>

      {onCancel && (
        <div className="flex justify-end gap-200 pr-200">
          <button
            type="button"
            className="typo-button2 text-text-alternative hover:text-text-normal active:text-text-strong cursor-pointer rounded-sm transition-colors"
            onClick={() => {
              if (draftTarget) draftContext?.save(draftTarget, '');
              onCancel();
            }}
          >
            취소
          </button>
          <button
            type="button"
            className="typo-button2 text-brand-primary disabled:text-text-disabled cursor-pointer rounded-sm transition-colors hover:opacity-80 active:opacity-60 disabled:cursor-not-allowed disabled:opacity-100"
            onClick={handleSubmit}
            disabled={cannotSubmit}
          >
            저장
          </button>
        </div>
      )}
    </div>
  );
}

export { CommentInput, type CommentInputProps };
