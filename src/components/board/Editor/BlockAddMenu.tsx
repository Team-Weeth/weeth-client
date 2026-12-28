'use client';

import { useState, useEffect, useLayoutEffect, useRef, RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Editor as TiptapEditor } from '@tiptap/core';
import { ImageIcon, Paperclip, Minus, Plus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  canShowBlockAddMenu,
  getBlockAddLine,
  insertHorizontalRule,
  shouldOpenUpward,
} from '@/lib/board/editor/blockAddMenu';
import { cn } from '@/lib/cn';

interface BlockAddMenuProps {
  editor: TiptapEditor;
  containerRef: RefObject<HTMLDivElement | null>;
  onImageUpload: () => void;
  onFileUpload: () => void;
}

interface MenuItem {
  label: string;
  icon: LucideIcon;
  command: () => void;
}

interface ButtonPos {
  top: number;
  left: number;
}

function BlockAddMenu({ editor, containerRef, onImageUpload, onFileUpload }: BlockAddMenuProps) {
  const [buttonPos, setButtonPos] = useState<ButtonPos | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const menuItems: MenuItem[] = [
    {
      label: '이미지 업로드',
      icon: ImageIcon,
      command: () => {
        onImageUpload();
        setMenuOpen(false);
      },
    },
    {
      label: '파일 업로드',
      icon: Paperclip,
      command: () => {
        onFileUpload();
        setMenuOpen(false);
      },
    },
    {
      label: '구분선',
      icon: Minus,
      command: () => {
        insertHorizontalRule(editor);
        setMenuOpen(false);
      },
    },
  ];

  // ① 커서 위치 추적 — 에디터 이벤트 + 스크롤/리사이즈 대응
  useEffect(() => {
    const update = () => {
      if (!containerRef.current || window.innerWidth <= 1000) {
        setButtonPos(null);
        setMenuOpen(false);
        return;
      }

      if (!canShowBlockAddMenu(editor)) {
        setButtonPos(null);
        setMenuOpen(false);
        return;
      }

      const line = getBlockAddLine(editor);
      const containerRect = containerRef.current.getBoundingClientRect();

      // 컨테이너 왼쪽 바깥: 버튼(28px) + 간격(12px) = 40px 앞에 배치
      // 라인 중앙 정렬: 라인 높이 중간에 버튼 세로 중앙 정렬
      setButtonPos({
        top: line.top + Math.round((line.height - 28) / 2),
        left: containerRect.left - 40,
      });
    };

    // 본문을 클릭하기 전에도 버튼이 보이도록 레이아웃이 잡힌 뒤 한 번 계산
    const initialFrame = requestAnimationFrame(update);
    editor.on('selectionUpdate', update);
    editor.on('transaction', update);
    editor.on('focus', update);
    editor.on('blur', update);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });

    return () => {
      cancelAnimationFrame(initialFrame);
      editor.off('selectionUpdate', update);
      editor.off('transaction', update);
      editor.off('focus', update);
      editor.off('blur', update);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [editor, containerRef]);

  // 메뉴가 화면 아래로 잘리지 않도록 그려지기 전에 높이를 재서 방향 결정 (스크롤로 버튼이 움직이면 재계산)
  useLayoutEffect(() => {
    if (!menuOpen || !buttonRef.current || !menuRef.current) return;
    setOpenUpward(
      shouldOpenUpward(
        buttonRef.current.getBoundingClientRect(),
        // 등장 애니메이션의 scale에 영향받지 않는 높이
        menuRef.current.offsetHeight,
        window.innerHeight,
      ),
    );
  }, [menuOpen, buttonPos]);

  // ② 메뉴 열린 상태에서 커서 이동 시 닫기
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    editor.on('selectionUpdate', close);
    return () => {
      editor.off('selectionUpdate', close);
    };
  }, [editor, menuOpen]);

  // ③ 메뉴 열린 상태에서 외부 포인터다운 시 닫기
  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        !buttonRef.current?.contains(e.target as Node) &&
        !menuRef.current?.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [menuOpen]);

  if (!buttonPos) return null;

  return createPortal(
    <div className="fixed z-50" style={{ top: buttonPos.top, left: buttonPos.left }}>
      <button
        ref={buttonRef}
        type="button"
        aria-label="블록 추가"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setMenuOpen((prev) => !prev)}
        className={cn(
          'border-line bg-container-neutral flex size-[28px] cursor-pointer items-center justify-center rounded-sm border transition-colors motion-reduce:transition-none',
          'text-icon-normal hover:bg-container-neutral-interaction',
        )}
      >
        <Plus
          size={20}
          className={cn(
            'transition-transform duration-200 motion-reduce:transition-none',
            menuOpen && 'rotate-45',
          )}
        />
      </button>

      {menuOpen && (
        <div
          ref={menuRef}
          className={cn(
            'animate-in fade-in zoom-in-95 border-line bg-container-neutral absolute left-0 z-50 min-w-[160px] rounded-md border p-100 shadow-md duration-150 motion-reduce:animate-none',
            openUpward
              ? 'bottom-full mb-100 origin-bottom-left'
              : 'top-full mt-100 origin-top-left',
          )}
        >
          {menuItems.map(({ label, icon: Icon, command }) => (
            <button
              key={label}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={command}
              className="hover:bg-container-neutral-interaction typo-body2 text-text-normal flex w-full cursor-pointer items-center gap-200 rounded-sm px-200 py-200 transition-colors"
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
}

export { BlockAddMenu, type BlockAddMenuProps };
