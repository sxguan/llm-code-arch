import { useEffect, useRef } from 'react';
import Markdown from 'react-markdown';
import { ArrowUp, Sparkles, X, Square, MessageSquareText } from 'lucide-react';

export default function Chat({ notice, messages, draft, edit, send, busy, close, cancel, error }) {
  const feed = useRef(null);
  const input = useRef(null);
  useEffect(() => {
    const log = feed.current;
    const last = log.lastElementChild;
    // Keep the beginning of a long answer in view.
    log.scrollTop = last?.tagName === 'ARTICLE' ? last.offsetTop - 16 : log.scrollHeight;
  }, [messages, busy]);
  useEffect(() => {
    if (!input.current) return;
    input.current.style.height = 'auto';
    input.current.style.height = input.current.scrollHeight + 'px';
  }, [draft]);
  return (
    <aside className="chat">
      <div className="bar">
        <MessageSquareText size={18} />
        Chat
        <button className="icon push" onClick={close} aria-label="Close chat">
          <X />
        </button>
      </div>
      <div className="messages" ref={feed} role="log">
        {messages.map(({ role, content }, i) =>
          role === 'user' ? (
            <p key={i} className="question">
              {content}
            </p>
          ) : (
            <article key={i}>
              <strong className="assistant">
                <Sparkles size={16} />
                ArchLens
              </strong>
              <Markdown skipHtml disallowedElements={['img']}>
                {content}
              </Markdown>
            </article>
          ),
        )}
        {busy && (
          <div className="thinking" role="status">
            <Sparkles size={16} />
            {busy === 'chat' ? 'Thinking' : 'Exploring component'}…
          </div>
        )}
      </div>
      {error}
      {notice ? (
        <p className="notice" role="status">
          {notice}
        </p>
      ) : (
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) send();
          }}
        >
          <textarea
            readOnly={busy === 'chat'}
            rows="1"
            ref={input}
            value={draft}
            onChange={(e) => edit(e.target.value)}
            placeholder="Ask about this codebase…"
            aria-label="Ask about this codebase"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                if (!busy) send();
              }
            }}
          />
          <div className="composer-actions">
            <span>Shift + Enter for a new line</span>
            {busy ? (
              <button
                type="button"
                key="stop"
                onClick={cancel}
                className="primary"
                aria-label="Cancel request"
              >
                <Square size={14} fill="currentColor" />
              </button>
            ) : (
              <button
                key="send"
                disabled={!draft.trim()}
                className="primary"
                aria-label="Send message"
              >
                <ArrowUp size={18} />
              </button>
            )}
          </div>
        </form>
      )}
    </aside>
  );
}
