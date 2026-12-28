'use client';

import { useState } from 'react';
import { FeedbackChatInput } from '@/components/feedback/FeedbackChatInput';
import { FeedbackChatMessageList } from '@/components/feedback/FeedbackChatMessageList';
import { FeedbackChatPanel } from '@/components/feedback/FeedbackChatPanel';
import { useFormDraft } from '@/hooks/draft/useFormDraft';
import { useFeedbackChat } from '@/hooks/feedback/useFeedbackChat';
import type { FeedbackChatUserMessage } from '@/types/feedback';

interface FeedbackChatProps {
  clubId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** A안 채팅형 서비스 피드백. 대화는 동아리별로 메모리에 보관돼 패널을 다시 열어도 이어진다. */
function FeedbackChat({ clubId, open, onOpenChange }: FeedbackChatProps) {
  const { messages, send, retry, restoreUnsent } = useFeedbackChat(clubId);
  const [input, setInput] = useState('');
  // 전송하면 입력창이 바로 비워지므로, 응답을 받지 못한 메시지도 함께 보존
  const unsentMessages = messages.filter(
    (message): message is FeedbackChatUserMessage =>
      message.role === 'user' && message.status !== 'sent' && !message.isDelivered,
  );

  useFormDraft({
    form: 'feedback-chat',
    // (main) 전 화면에 떠 있어 대화 도중 경로가 바뀔 수 있으므로 동아리 단위로 보존
    scope: clubId,
    value: input || unsentMessages.length > 0 ? { input, unsentMessages, open } : null,
    onRestore: (draft) => {
      setInput(draft.input);
      restoreUnsent(draft.unsentMessages);
      if (draft.open) onOpenChange(true);
    },
  });

  const handleOpenChange = (next: boolean) => {
    if (!next) setInput('');
    onOpenChange(next);
  };

  return (
    <FeedbackChatPanel
      open={open}
      onOpenChange={handleOpenChange}
      title="서비스 피드백"
      footer={<FeedbackChatInput value={input} onValueChange={setInput} onSend={send} />}
    >
      <FeedbackChatMessageList messages={messages} onRetry={retry} />
    </FeedbackChatPanel>
  );
}

export { FeedbackChat, type FeedbackChatProps };
