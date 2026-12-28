import { create } from 'zustand';
import { combine, devtools } from 'zustand/middleware';

import type { PostDetail } from '@/types/board';
import {
  isFileReferencedInContent,
  isAttachmentNodeInContent,
} from '@/lib/board/getUnreferencedFiles';

export interface UploadFileItem {
  id: string;
  file?: File;
  fileName: string;
  fileUrl: string;
  storageKey: string;
  fileSize: number;
  contentType: string;
  uploaded: boolean;
  isExisting?: boolean;
  /**
   * 수정 진입 시점에 본문에 인라인 참조되어 있었는지.
   * 인라인된 적 없는 첨부(구버전 게시글)는 에디터에서 지울 방법이 없으므로,
   * 사용자가 지운 파일과 구분하기 위해 기록한다.
   */
  wasInlined?: boolean;
}

interface Snapshot {
  board: number;
  title: string;
  content: string;
  fileIds: string[];
}

const initialState = {
  board: null as number | null,
  title: '',
  generationNumber: 0,
  part: '',
  category: '',
  studyName: '',
  week: 0,
  content: '',
  files: [] as UploadFileItem[],
  status: 'DRAFT' as 'DRAFT' | 'PUBLISHED',
  _snapshot: null as Snapshot | null,
  _allowNavigation: null as (() => void) | null,
};

export type PostState = typeof initialState;

export const usePostStore = create(
  devtools(
    combine(initialState, (set, get) => ({
      setBoard: (board: number | null) => set({ board }, false, 'setBoard'),
      setTitle: (title: string) => set({ title }, false, 'setTitle'),
      setGenerationNumber: (generationNumber: number) =>
        set({ generationNumber }, false, 'setgenerationNumber'),
      setPart: (part: string) => set({ part }, false, 'setPart'),
      setCategory: (category: string) => set({ category }, false, 'setCategory'),
      setStudyName: (studyName: string) => set({ studyName }, false, 'setStudyName'),
      setWeek: (week: number) => set({ week }, false, 'setWeek'),
      setContent: (content: string) => set({ content }, false, 'setContent'),

      addFile: (file: UploadFileItem) =>
        set((state) => ({ files: [...state.files, file] }), false, 'addFile'),

      addFiles: (newFiles: UploadFileItem[]) =>
        set((state) => ({ files: [...state.files, ...newFiles] }), false, 'addFiles'),

      removeFile: (id: string | number) =>
        set(
          (state) => {
            const target = state.files.find((f) => f.id === id);
            if (target?.fileUrl.startsWith('blob:')) URL.revokeObjectURL(target.fileUrl);
            return { files: state.files.filter((f) => f.id !== id) };
          },
          false,
          'removeFile',
        ),

      markUploaded: (id: string, storageKey: string, fileUrl: string) =>
        set(
          (state) => ({
            files: state.files.map((f) => {
              if (f.id !== id) return f;
              if (f.fileUrl.startsWith('blob:')) URL.revokeObjectURL(f.fileUrl);
              return { ...f, storageKey, fileUrl, uploaded: true };
            }),
          }),
          false,
          'markUploaded',
        ),

      setStatus: (status: 'DRAFT' | 'PUBLISHED') => set({ status }, false, 'setStatus'),

      setAllowNavigation: (fn: (() => void) | null) =>
        set({ _allowNavigation: fn }, false, 'setAllowNavigation'),

      reset: () => {
        const { files } = get();
        for (const f of files) {
          if (f.fileUrl.startsWith('blob:')) URL.revokeObjectURL(f.fileUrl);
        }
        set(initialState, false, 'reset');
      },

      initFromDetail: (post: PostDetail) => {
        const { files } = get();
        for (const f of files) {
          if (f.fileUrl.startsWith('blob:')) URL.revokeObjectURL(f.fileUrl);
        }

        const fileIds = post.fileUrls.map((f) => String(f.fileId));
        set(
          {
            ...initialState,
            board: post.boardId,
            title: post.title,
            content: post.content,
            files: post.fileUrls.map((f) => ({
              id: String(f.fileId),
              fileName: f.fileName,
              fileUrl: f.fileUrl,
              storageKey: f.storageKey,
              fileSize: f.fileSize,
              contentType: f.contentType,
              uploaded: true,
              isExisting: true,
              // 이미지(<img>)든 첨부 노드든 본문에 있던 파일은 노드를 지우면 함께 지운다
              wasInlined:
                isFileReferencedInContent(f, post.content) ||
                isAttachmentNodeInContent(f, post.content),
            })),
            _snapshot: { board: post.boardId, title: post.title, content: post.content, fileIds },
          },
          false,
          'initFromDetail',
        );
      },

      restoreDraft: (draft: Pick<PostState, 'board' | 'title' | 'content' | 'files'>) =>
        set(draft, false, 'restoreDraft'),

      getPayload: () => {
        const state = get();
        return {
          title: state.title,
          content: state.content,
          files: state.files
            .filter(
              (f) =>
                f.uploaded &&
                (isFileReferencedInContent(f, state.content) ||
                  isAttachmentNodeInContent(f, state.content)),
            )
            .map((f) => ({
              fileName: f.fileName,
              storageKey: f.storageKey,
              fileSize: f.fileSize,
              contentType: f.contentType,
            })),
        };
      },
    })),
    { name: 'PostStore' },
  ),
);
