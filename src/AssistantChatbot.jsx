import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { QUICK_PROMPTS, answerLedgerQuery } from './assistantEngine.js';

function createWelcomeMessage(userName) {
  const firstName = (userName || '').trim().split(/\s+/)[0] || 'there';
  return {
    id: 'welcome',
    role: 'assistant',
    text: `Hi ${firstName}! I'm your local Ledger Assistant. Ask me about your spending, budgets, targets, lending dues, purses, or how to use the app.`,
  };
}

export default function AssistantChatbot({
  user,
  items,
  budgets,
  categories,
  targets,
  dues,
  monthlySavingsTargets,
  purses,
  incomeSources,
  notices,
  month,
  prefs,
  fmt,
  onNavigate,
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState(() => [createWelcomeMessage(user?.name)]);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      if (listRef.current) {
        listRef.current.scrollTop = listRef.current.scrollHeight;
      }
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, messages]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  function sendQuery(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return;

    const userMsg = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: trimmed,
    };

    const lastModuleId = [...messages]
      .reverse()
      .find((m) => m.role === 'assistant' && m.moduleId)?.moduleId;

    const reply = answerLedgerQuery(trimmed, {
      items,
      budgets,
      categories,
      targets,
      dues,
      monthlySavingsTargets,
      purses,
      incomeSources,
      notices,
      month,
      prefs,
      fmt,
      lastModuleId,
    });

    const botMsg = {
      id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'assistant',
      text: reply.text,
      action: reply.action,
      moduleId: reply.moduleId,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendQuery(input);
  }

  function resetChat() {
    setMessages([createWelcomeMessage(user?.name)]);
    setInput('');
    inputRef.current?.focus();
  }

  const dock = (
    <div className="assistant-dock" aria-live="polite">
      {open && (
        <section
          className="assistant-panel"
          role="dialog"
          aria-label="Ledger Assistant chatbot"
        >
          <header className="assistant-head">
            <div className="assistant-head-info">
              <span className="assistant-badge" aria-hidden="true">
                <Sparkles size={15} />
              </span>
              <div>
                <h2>Ledger Assistant</h2>
                <small>Local-first · Answers from your data</small>
              </div>
            </div>
            <div className="assistant-head-actions">
              <button
                type="button"
                className="icon-quiet"
                onClick={resetChat}
                title="Reset conversation"
                aria-label="Reset conversation"
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                className="icon-quiet"
                onClick={() => setOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
              >
                <X size={16} />
              </button>
            </div>
          </header>

          <div className="assistant-messages" ref={listRef}>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`assistant-msg assistant-msg-${msg.role}`}
              >
                <div className="assistant-bubble">
                  <p>{msg.text}</p>
                  {msg.action && (
                    <button
                      type="button"
                      className="assistant-action-btn"
                      onClick={() => {
                        onNavigate?.(msg.action.page);
                        setOpen(false);
                      }}
                    >
                      {msg.action.label}
                      <ArrowRight size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="assistant-chips" aria-label="Suggested questions">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="assistant-chip"
                onClick={() => sendQuery(prompt)}
              >
                {prompt}
              </button>
            ))}
          </div>

          <form className="assistant-form" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about spending, budgets, dues…"
              aria-label="Ask Ledger Assistant"
            />
            <button
              type="submit"
              className="assistant-send"
              disabled={!input.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className={`assistant-launcher ${open ? 'is-open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Close Ledger Assistant' : 'Open Ledger Assistant'}
      >
        {open ? <X size={18} /> : <MessageCircle size={18} />}
        <span>{open ? 'Close' : 'Ask Ledger'}</span>
      </button>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dock, document.body) : dock;
}
