'use client';

import { Fragment, useState, useSyncExternalStore } from 'react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useQueryClient } from '@tanstack/react-query';

import { Icon } from '@/components/ui/Icon';
import InfoCircleIcon from '@/assets/icons/info_circle.svg';
import { BoardCard } from '@/components/admin/board/BoardCard';
import { BoardToolbar } from '@/components/admin/board/BoardToolbar';
import { CreateBoardModal } from '@/components/admin/board/modal/CreateBoardModal';
import { getBoardDraftForm } from '@/components/admin/board/modal/BoardFormModal';
import { EditBoardModal } from '@/components/admin/board/modal/EditBoardModal';
// TODO: 휴지통 API 정상화되면 TrashBoardModal import 복원
import { useReopenDraftForm } from '@/hooks/draft/useReopenDraftForm';
import { useBoardDragReorder } from '@/hooks/admin';
import { useAdminBoardsQuery } from '@/hooks/queries/admin/useAdminBoardsQuery';
import {
  useCreateBoardMutation,
  useUpdateBoardMutation,
  useToggleBoardCommentMutation,
  useDeleteBoardMutation,
  useUpdateBoardOrderMutation,
} from '@/hooks/mutations/admin';
import { adminQueryKeys } from '@/hooks/queries/admin/adminQueryKeys';
import { ADMIN_BOARD_ERROR, getApiErrorCode, getApiErrorMessage } from '@/lib/apis/adminBoard';
import { useClubId } from '@/stores';
import { toastError, toastSuccess, toastWarning } from '@/stores/useToastStore';
import { toApiPermission } from '@/utils/admin/boardMapper';
import { matchesSearch } from '@/utils/shared/matchesSearch';
import type { Board, BoardKind, BoardListCache } from '@/types/admin/board';
import type { BoardFormData } from '@/components/admin/board/modal/constants';
import { SortableBoardCard } from './SortableBoardCard';
import { BoardAdminSkeleton } from './BoardAdminSkeleton';

function subscribeMounted() {
  return () => {};
}

const FIXED_BOARD_ORDER: BoardKind[] = ['ALL', 'NOTICE'];

function compareFixedBoards(a: Board, b: Board) {
  const ai = FIXED_BOARD_ORDER.indexOf(a.kind);
  const bi = FIXED_BOARD_ORDER.indexOf(b.kind);
  return (ai === -1 ? FIXED_BOARD_ORDER.length : ai) - (bi === -1 ? FIXED_BOARD_ORDER.length : bi);
}

function getFixedBoardKey(board: Board) {
  return `fixed-${board.kind}-${board.boardId}`;
}

function handleNameMutationError(setNameError: (msg: string) => void) {
  return (err: unknown) => {
    const code = getApiErrorCode(err);
    if (code === ADMIN_BOARD_ERROR.DUPLICATE_NAME) {
      setNameError('같은 이름의 게시판이 이미 있어요.');
    } else {
      toastError(getApiErrorMessage(err));
    }
  };
}

function BoardPageContent() {
  const clubId = useClubId();
  const queryClient = useQueryClient();
  const { data, isLoading } = useAdminBoardsQuery();
  const [searchValue, setSearchValue] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createNameError, setCreateNameError] = useState<string | null>(null);
  const [editingBoardId, setEditingBoardId] = useState<number | null>(null);
  const [editNameError, setEditNameError] = useState<string | null>(null);
  const [pendingToggleIds, setPendingToggleIds] = useState<Set<number>>(() => new Set());

  useReopenDraftForm<{ boardId: number | null }>({
    owner: 'board-form',
    target:
      editingBoardId !== null
        ? { boardId: editingBoardId }
        : createModalOpen
          ? { boardId: null }
          : null,
    getFormName: ({ boardId }) => getBoardDraftForm(boardId),
    onReopen: ({ boardId }) => {
      if (boardId === null) setCreateModalOpen(true);
      else setEditingBoardId(boardId);
    },
  });

  const addPendingToggle = (boardId: number) =>
    setPendingToggleIds((prev) => {
      const next = new Set(prev);
      next.add(boardId);
      return next;
    });

  const removePendingToggle = (boardId: number) =>
    setPendingToggleIds((prev) => {
      const next = new Set(prev);
      next.delete(boardId);
      return next;
    });
  const mounted = useSyncExternalStore(
    subscribeMounted,
    () => true,
    () => false,
  );
  // TODO: 휴지통 API 정상화되면 복원
  // const [trashModalOpen, setTrashModalOpen] = useState(false);

  const cacheKey = adminQueryKeys.boards(clubId);
  const updateCache = (updater: (prev: BoardListCache) => BoardListCache) => {
    queryClient.setQueryData<BoardListCache>(cacheKey, (prev) => (prev ? updater(prev) : prev));
  };

  const { mutate: updateBoardOrder } = useUpdateBoardOrderMutation();
  const { handleDragStart, handleDragEnd } = useBoardDragReorder({ onReorder: updateBoardOrder });

  const { mutate: createBoard } = useCreateBoardMutation({
    onSuccess: () => {
      setCreateModalOpen(false);
      toastSuccess('게시판이 생성되었어요.');
    },
    onError: (err) => {
      // 목록 캐시가 오래됐거나 다른 관리자가 먼저 만든 경우 제출 단계에서 한도에 걸릴 수 있다.
      if (getApiErrorCode(err) === ADMIN_BOARD_ERROR.BOARD_LIMIT_EXCEEDED) {
        setCreateModalOpen(false);
        toastWarning('게시판 개수가 한도에 도달했어요.');
        // 한도에 걸렸다는 건 캐시가 서버와 어긋났다는 뜻이라, 개수와 생성 가능 여부를 다시 받아온다.
        queryClient.invalidateQueries({ queryKey: cacheKey });
        return;
      }
      handleNameMutationError(setCreateNameError)(err);
    },
  });

  const { mutate: updateBoard } = useUpdateBoardMutation({
    onSuccess: () => {
      setEditingBoardId(null);
      toastSuccess('게시판이 수정되었어요.');
    },
    onError: handleNameMutationError(setEditNameError),
  });

  const { mutate: deleteBoard } = useDeleteBoardMutation({
    onSuccess: () => {
      setEditingBoardId(null);
      toastSuccess('게시판이 삭제되었어요.');
    },
    onError: (err) => {
      const code = getApiErrorCode(err);
      if (code === ADMIN_BOARD_ERROR.BOARD_NOT_FOUND) {
        toastError('이미 삭제된 게시판이에요.');
      } else {
        toastError(getApiErrorMessage(err));
      }
    },
  });

  const { mutate: toggleComment } = useToggleBoardCommentMutation({
    onSuccess: () => toastSuccess('댓글 허용 설정을 변경했어요.'),
    onError: (err) => toastError(getApiErrorMessage(err)),
  });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (isLoading || !data) return <BoardAdminSkeleton />;

  const { boards, maxBoardCount, canCreateBoard } = data;

  // 서버 한도에는 공지 같은 고정 게시판이 들어간다.
  // 화면에는 사용자가 실제로 추가할 수 있는 몫만 보여줘야 숫자가 맞는다.
  const countedFixedBoards = boards.filter((b) => !b.editable && b.kind !== 'ALL').length;
  const maxCustomBoardCount = maxBoardCount - countedFixedBoards;

  const handleCreateBoard = (formData: BoardFormData) => {
    setCreateNameError(null);
    createBoard({
      name: formData.name.trim(),
      description: formData.description.trim(),
      type: 'GENERAL',
      commentEnabled: formData.commentEnabled,
      ...toApiPermission(formData.visibility),
    });
  };

  const handleToggleComments = (boardId: number, next: boolean) => {
    if (pendingToggleIds.has(boardId)) return;

    const target = boards.find((b) => b.boardId === boardId);
    if (!target) return;

    const snapshot = queryClient.getQueryData<BoardListCache>(cacheKey);

    updateCache((prev) => ({
      ...prev,
      boards: prev.boards.map((b) => (b.boardId === boardId ? { ...b, commentEnabled: next } : b)),
    }));

    addPendingToggle(boardId);

    toggleComment(
      {
        boardId,
        body: {
          description: target.description,
          commentEnabled: next,
          ...toApiPermission(target.visibility),
        },
      },
      {
        onError: () => {
          queryClient.setQueryData(cacheKey, snapshot);
        },
        onSettled: () => removePendingToggle(boardId),
      },
    );
  };

  const handleMoveToTrash = (board: Board) => {
    deleteBoard(board.boardId);
  };

  // TODO: 휴지통 API 정상화되면 복원
  // const handleRestoreFromTrash = (boardId: number) => {
  //   updateCache((prev) => {
  //     const trashed = prev.trashedBoards.find((b) => b.boardId === boardId);
  //     if (!trashed) return prev;
  //     const restored: Board = {
  //       boardId: trashed.boardId,
  //       name: trashed.name,
  //       description: trashed.description,
  //       kind: trashed.kind,
  //       visibility: trashed.visibility,
  //       postCount: trashed.postCount,
  //       commentEnabled: trashed.commentEnabled,
  //       editable: trashed.editable,
  //     };
  //     return {
  //       boards: [...prev.boards, restored],
  //       trashedBoards: prev.trashedBoards.filter((b) => b.boardId !== boardId),
  //     };
  //   });
  // };
  //
  // const handlePermanentDelete = (boardId: number) => {
  //   updateCache((prev) => ({
  //     ...prev,
  //     trashedBoards: prev.trashedBoards.filter((b) => b.boardId !== boardId),
  //   }));
  // };

  const query = searchValue.trim();
  const filteredBoards = boards.filter((b) => matchesSearch(b.name, query));

  const fixedBoards = filteredBoards.filter((b) => !b.editable).sort(compareFixedBoards);
  const customBoards = filteredBoards.filter((b) => b.editable);

  const handleCreateClick = () => {
    if (!canCreateBoard) {
      toastWarning(`게시판은 최대 ${maxCustomBoardCount}개까지 만들 수 있어요.`);
      return;
    }
    setCreateModalOpen(true);
  };

  const editingBoard =
    editingBoardId !== null ? (boards.find((b) => b.boardId === editingBoardId) ?? null) : null;

  const getToggleProps = (board: Board) => ({
    onToggleComments: (next: boolean) => handleToggleComments(board.boardId, next),
    commentTogglePending: pendingToggleIds.has(board.boardId),
  });

  const getEditableProps = (board: Board) => ({
    onEdit: () => setEditingBoardId(board.boardId),
    onDelete: () => handleMoveToTrash(board),
  });

  return (
    <div className="flex min-w-0 flex-col gap-400 p-700">
      <BoardToolbar
        searchValue={searchValue}
        onSearchChange={setSearchValue}
        // TODO: 휴지통 API 정상화되면 복원
        // trashCount={trashedBoards.length}
        // onTrashClick={() => setTrashModalOpen(true)}
        onCreateClick={handleCreateClick}
      />

      <div className="flex flex-col gap-400">
        <div className="flex flex-col gap-400 overflow-x-auto">
          {fixedBoards.length > 0 && (
            <div className="flex flex-col gap-400">
              {fixedBoards.map((board, index) => (
                <Fragment key={getFixedBoardKey(board)}>
                  {index > 0 && <div className="border-line w-full border-t" />}
                  <BoardCard board={board} draggable={false} {...getToggleProps(board)} />
                </Fragment>
              ))}
            </div>
          )}

          {fixedBoards.length > 0 && customBoards.length > 0 && (
            <div className="border-line w-full border-t" />
          )}

          {customBoards.length > 0 &&
            (query || !mounted ? (
              <div className="flex flex-col gap-200">
                {customBoards.map((board) => (
                  <BoardCard
                    key={board.boardId}
                    board={board}
                    draggable={false}
                    {...getToggleProps(board)}
                    {...getEditableProps(board)}
                  />
                ))}
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={customBoards.map((b) => b.boardId)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="flex flex-col gap-200">
                    {customBoards.map((board) => (
                      <SortableBoardCard
                        key={board.boardId}
                        board={board}
                        {...getToggleProps(board)}
                        {...getEditableProps(board)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            ))}
        </div>

        <div className="bg-container-neutral-alternative flex h-12 items-center gap-200 rounded-md p-300">
          <Icon src={InfoCircleIcon} size={20} className="text-icon-alternative" />
          <p className="typo-body2 text-text-alternative min-w-0 flex-1 truncate">
            게시판 추가는 최대 {maxCustomBoardCount}개까지 가능합니다.
          </p>
        </div>
      </div>

      <CreateBoardModal
        open={createModalOpen}
        onOpenChange={(open) => {
          setCreateModalOpen(open);
          if (!open) setCreateNameError(null);
        }}
        onSubmit={handleCreateBoard}
        nameError={createNameError}
        onNameChange={() => setCreateNameError(null)}
      />

      {/* TODO: 휴지통 API 정상화되면 복원
      <TrashBoardModal
        open={trashModalOpen}
        onOpenChange={setTrashModalOpen}
        boards={trashedBoards}
        onRestore={handleRestoreFromTrash}
        onPermanentDelete={handlePermanentDelete}
      />
      */}

      <EditBoardModal
        open={editingBoardId !== null}
        onOpenChange={(next) => {
          if (!next) {
            setEditingBoardId(null);
            setEditNameError(null);
          }
        }}
        board={editingBoard}
        onSubmit={(formData) => {
          if (editingBoardId === null) return;
          setEditNameError(null);
          updateBoard({
            boardId: editingBoardId,
            body: {
              name: formData.name.trim(),
              description: formData.description.trim(),
              commentEnabled: formData.commentEnabled,
              ...toApiPermission(formData.visibility),
            },
          });
        }}
        onDelete={(board) => deleteBoard(board.boardId)}
        nameError={editNameError}
        onNameChange={() => setEditNameError(null)}
      />
    </div>
  );
}

export { BoardPageContent };
