'use client';

import { useState, useEffect, RefObject } from 'react';
import { BubbleMenu } from '@tiptap/react';
import { Editor as TiptapEditor } from '@tiptap/core';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import {
  MARK_BUTTONS,
  HEADING_BUTTONS,
  LINK_BUTTON,
  BubbleMenuItem,
  BubbleActiveKey,
} from '@/constants/board/bubbleMenu';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/Tooltip';
import { LinkInput } from '@/components/board/Editor/LinkInput';

const ICON_SIZE = 15;

const bubbleButtonVariants = cva('rounded px-200 py-100 transition-colors', {
  variants: {
    active: {
      true: 'text-brand-primary',
      false: 'text-icon-alternative hover:bg-container-neutral-interaction',
    },
  },
  defaultVariants: { active: false },
});

interface BubbleMenuBarProps {
  editor: TiptapEditor;
  containerRef: RefObject<HTMLDivElement | null>;
}

function getActiveStates(editor: TiptapEditor): Record<BubbleActiveKey, boolean> {
  const bold = editor.isActive('bold');
  const italic = editor.isActive('italic');
  const code = editor.isActive('code');
  const link = editor.isActive('link');

  const heading1 = editor.isActive('heading', { level: 1 });
  const heading2 = editor.isActive('heading', { level: 2 });
  const heading3 = editor.isActive('heading', { level: 3 });

  return {
    plainText: !bold && !italic && !code && !link && !heading1 && !heading2 && !heading3,
    bold,
    italic,
    code,
    link,
    heading1,
    heading2,
    heading3,
  };
}

function useEditorActiveStates(editor: TiptapEditor): Record<BubbleActiveKey, boolean> {
  const [states, setStates] = useState(() => getActiveStates(editor));

  useEffect(() => {
    const handler = () => {
      const next = getActiveStates(editor);
      setStates((prev) => {
        const keys = Object.keys(next) as BubbleActiveKey[];
        if (keys.every((key) => prev[key] === next[key])) return prev;
        return next;
      });
    };
    editor.on('transaction', handler);
    return () => {
      editor.off('transaction', handler);
    };
  }, [editor]);

  return states;
}

function renderButtons(
  items: BubbleMenuItem[],
  editor: TiptapEditor,
  active: Record<BubbleActiveKey, boolean>,
) {
  return items.map(({ key, label, icon: Icon, command }) => (
    <Tooltip key={key}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          onMouseDown={(e) => {
            e.preventDefault();
            command(editor);
          }}
          className={cn(bubbleButtonVariants({ active: active[key] }))}
        >
          <Icon size={ICON_SIZE} />
        </button>
      </TooltipTrigger>
      <TooltipContent variant="sm">{label}</TooltipContent>
    </Tooltip>
  ));
}

export function BubbleMenuBar({ editor, containerRef }: BubbleMenuBarProps) {
  const active = useEditorActiveStates(editor);
  const [showLinkInput, setShowLinkInput] = useState(false);

  return (
    <BubbleMenu
      editor={editor}
      tippyOptions={{
        duration: 100,
        placement: 'top-start',
        appendTo: () => containerRef.current ?? document.body,
      }}
      shouldShow={({ editor: e, state }) => {
        if (e.isActive('table')) return false;
        if (e.isActive('inlineImage') || e.isActive('imageGroup') || e.isActive('fileAttachment'))
          return false;
        const { from, to } = state.selection;
        return from !== to;
      }}
      className="border-line bg-container-neutral flex flex-col items-start rounded-md border p-100 shadow-md"
    >
      <TooltipProvider>
        <div className="flex items-center">
          {renderButtons(MARK_BUTTONS, editor, active)}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={LINK_BUTTON.label}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setShowLinkInput((prev) => !prev);
                }}
                className={cn(bubbleButtonVariants({ active: active.link }))}
              >
                <LINK_BUTTON.icon size={ICON_SIZE} />
              </button>
            </TooltipTrigger>
            <TooltipContent variant="sm">{LINK_BUTTON.label}</TooltipContent>
          </Tooltip>
          <div className="bg-line mx-100 h-4 w-px" />
          {renderButtons(HEADING_BUTTONS, editor, active)}
        </div>
        {showLinkInput && (
          <div className="animate-in fade-in pt-100 duration-150 motion-reduce:animate-none">
            <LinkInput
              editor={editor}
              onClose={() => {
                setShowLinkInput(false);
                editor.commands.blur();
              }}
            />
          </div>
        )}
      </TooltipProvider>
    </BubbleMenu>
  );
}
