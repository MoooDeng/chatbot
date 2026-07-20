import type { RefObject, UIEvent } from 'react';
import { Bot, UserRound } from 'lucide-react';
import type { ChatMessage } from './chatTypes';

type MessageListProps = {
  messages: ChatMessage[];
  isLoading: boolean;
  scrollAnchorRef: RefObject<HTMLDivElement>;
  onScrollStateChange: (isAwayFromBottom: boolean) => void;
};

const BOTTOM_THRESHOLD_PX = 80;

export function MessageList({
  messages,
  isLoading,
  scrollAnchorRef,
  onScrollStateChange
}: MessageListProps) {
  function handleScroll(event: UIEvent<HTMLElement>) {
    const element = event.currentTarget;
    const distanceFromBottom = element.scrollHeight - element.scrollTop - element.clientHeight;

    onScrollStateChange(distanceFromBottom > BOTTOM_THRESHOLD_PX);
  }

  return (
    <section className="message-list" aria-live="polite" onScroll={handleScroll}>
      {messages.map((message) => (
        <article className={`message-row ${message.role}`} key={message.id}>
          <div className="avatar" aria-hidden="true">
            {message.role === 'assistant' ? <Bot size={18} /> : <UserRound size={18} />}
          </div>
          <div className="message-bubble">
            <p>{message.content}</p>
          </div>
        </article>
      ))}

      {isLoading && (
        <article className="message-row assistant">
          <div className="avatar" aria-hidden="true">
            <Bot size={18} />
          </div>
          <div className="message-bubble loading-bubble">
            <span />
            <span />
            <span />
          </div>
        </article>
      )}

      <div className="scroll-anchor" ref={scrollAnchorRef} />
    </section>
  );
}
