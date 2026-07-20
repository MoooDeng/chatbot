import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Send, Sparkles } from 'lucide-react';
import { MessageList } from './MessageList';
import { sendChatMessage } from './chatService';
import type { ChatMessage } from './chatTypes';

const welcomeMessage: ChatMessage = {
  id: crypto.randomUUID(),
  role: 'assistant',
  content: 'สวัสดีค่ะ Tiffany Concierge พร้อมช่วยแนะนำสินค้า รายละเอียดบริการ และข้อมูลการสั่งซื้อค่ะ'
};

export function ChatWindow() {
  const [messages, setMessages] = useState<ChatMessage[]>([welcomeMessage]);
  const [input, setInput] = useState('');
  const [threadId, setThreadId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showScrollButton, setShowScrollButton] = useState(false);
  const scrollAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showScrollButton) {
      scrollToLatest();
    }
  }, [messages, isLoading, showScrollButton]);

  function scrollToLatest() {
    scrollAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }

  function handleScrollStateChange(isAwayFromBottom: boolean) {
    setShowScrollButton(isAwayFromBottom);
  }

  function handleScrollButtonClick() {
    scrollToLatest();
    setShowScrollButton(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedMessage = input.trim();

    if (!trimmedMessage || isLoading) {
      return;
    }

    console.groupCollapsed('[ChatWindow] submit message');
    console.log('current state', {
      threadId,
      messageCount: messages.length,
      isLoading
    });

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: trimmedMessage
    };

    setMessages((current) => [...current, userMessage]);
    setInput('');
    setError('');
    setIsLoading(true);
    setShowScrollButton(false);

    try {
      console.log('sending user message', {
        messageId: userMessage.id,
        messagePreview: trimmedMessage.length > 40 ? `${trimmedMessage.slice(0, 40)}...` : trimmedMessage
      });

      const result = await sendChatMessage({
        message: trimmedMessage,
        threadId
      });

      console.log('assistant result', {
        threadId: result.threadId,
        answerLength: result.answer.length
      });

      setThreadId(result.threadId);
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: result.answer
        }
      ]);
    } catch (apiError) {
      const message = apiError instanceof Error ? apiError.message : 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ';
      console.error('chat failed', apiError);

      setError(message);
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: 'ขออภัยค่ะ ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง'
        }
      ]);
    } finally {
      setIsLoading(false);
      console.log('submit complete');
      console.groupEnd();
    }
  }

  return (
    <section className="chat-window" aria-label="Tiffany Concierge Chat">
      <header className="chat-header">
        <div>
          <span className="eyebrow">Tiffany Concierge</span>
          <h1>Luxury Product Advisor</h1>
        </div>
        <div className="status-chip">
          <Sparkles size={16} />
          <span>Mock Agent</span>
        </div>
      </header>

      <div className="chat-body">
        <MessageList
          messages={messages}
          isLoading={isLoading}
          scrollAnchorRef={scrollAnchorRef}
          onScrollStateChange={handleScrollStateChange}
        />

        {showScrollButton && (
          <button className="scroll-to-bottom-button" type="button" onClick={handleScrollButtonClick}>
            <ArrowDown size={18} />
            <span>ล่าสุด</span>
          </button>
        )}
      </div>

      {error && <p className="error-text">{error}</p>}

      <form className="chat-form" onSubmit={handleSubmit}>
        <label className="sr-only" htmlFor="chat-input">
          พิมพ์ข้อความ
        </label>
        <input
          id="chat-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="สอบถามสินค้า ราคา บริการ หรือโปรโมชัน..."
          disabled={isLoading}
        />
        <button type="submit" disabled={isLoading || input.trim().length === 0} aria-label="ส่งข้อความ">
          <Send size={18} />
        </button>
      </form>
    </section>
  );
}
