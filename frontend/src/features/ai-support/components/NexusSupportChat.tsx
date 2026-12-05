import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { ApiError, apiErrorMessage } from '../../../services/api/client';
import { getAuction, getCatalogProduct } from '../../../services/api/catalog';
import { getSession } from '../../../services/auth/session';
import { getSupportChatHistory, sendSupportMessage } from '../services/aiSupportService';
import { FAQ_DATA } from '../services/faqData.mjs';
import { getQuickQuestionGroups, searchFAQ } from '../services/faqMatcher.mjs';
import type { FAQRole } from '../services/faqData.mjs';
import '../styles/nexus-support-chat.css';

type MessageKind = 'assistant' | 'user' | 'error';

interface ChatMessage {
  id: number;
  kind: MessageKind;
  text: string;
  relatedQuestionIds?: string[];
}

function getErrorDetails(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return error instanceof Error ? error.message : 'Không thể gửi tin nhắn. Vui lòng thử lại.';
  }

  const diagnostic: string[] = [];
  if (error.code) diagnostic.push(error.code);
  if (error.data && typeof error.data === 'object' && 'upstreamStatus' in error.data) {
    const upstreamStatus = error.data.upstreamStatus;
    if (typeof upstreamStatus === 'number') diagnostic.push(`Gemini HTTP ${upstreamStatus}`);
  } else if (error.status > 0) {
    diagnostic.push(`HTTP ${error.status}`);
  }
  return `${apiErrorMessage(error)}${diagnostic.length ? ` (${diagnostic.join(' · ')})` : ''}`;
}

async function getCurrentProductContext(pathname: string, search: string): Promise<string | undefined> {
  const match = pathname.match(/^\/products\/([^/]+)$/);
  if (!match) return undefined;

  const product = await getCatalogProduct(decodeURIComponent(match[1]));
  const auctionId = new URLSearchParams(search).get('auctionId');
  const auction = auctionId ? await getAuction(auctionId) : null;
  if (auction && auction.productId !== product.id) {
    throw new Error('Phiên đấu giá không thuộc sản phẩm đang xem.');
  }

  return JSON.stringify({
    page: 'Chi tiết sản phẩm Nexus',
    product: {
      name: product.name,
      description: product.description,
      category: product.categoryName,
      basePrice: product.basePrice,
      status: product.status,
    },
    auction: auction
      ? {
          startingPrice: auction.startingPrice,
          currentPrice: auction.currentPrice,
          status: auction.status,
          startTime: auction.startTime,
          endTime: auction.endTime,
        }
      : undefined,
  });
}

function getFAQRoles(): FAQRole[] {
  return (getSession()?.roles ?? [])
    .map((role) => role.toUpperCase())
    .filter((role): role is FAQRole => role === 'BUYER' || role === 'SELLER');
}

export default function NexusSupportChat() {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [roles, setRoles] = useState(getFAQRoles);
  const quickQuestionGroups = getQuickQuestionGroups(FAQ_DATA, roles);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 0, kind: 'assistant', text: 'Xin chào! Tôi có thể hỗ trợ gì về Nexus?' },
  ]);
  const nextId = useRef(1);
  const sendingRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const refreshRoles = () => setRoles(getFAQRoles());
    window.addEventListener('nexus:session-changed', refreshRoles);
    window.addEventListener('storage', refreshRoles);
    return () => {
      window.removeEventListener('nexus:session-changed', refreshRoles);
      window.removeEventListener('storage', refreshRoles);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getSupportChatHistory()
      .then((history) => {
        if (!active) return;
        const restoredMessages = history.flatMap((entry): ChatMessage[] => [
          { id: nextId.current++, kind: 'user', text: entry.userMessage },
          { id: nextId.current++, kind: 'assistant', text: entry.reply },
        ]);
        setMessages((current) => [current[0], ...restoredMessages, ...current.slice(1)]);
      })
      .catch((error: unknown) => {
        if (active) addMessage('error', getErrorDetails(error));
      })
      .finally(() => {
        if (active) setIsLoadingHistory(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isOpen) messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [isOpen, messages, isSending]);

  const addMessage = (kind: MessageKind, text: string) => {
    const nextMessage = { id: nextId.current++, kind, text };
    setMessages((current) => [...current, nextMessage]);
  };

  const handleFaqQuestion = async (question: string) => {
    const text = question.trim();
    if (!text || sendingRef.current) return;

    addMessage('user', text);
    setMessage('');
    const result = searchFAQ(text, FAQ_DATA, roles);
    if (result.type === 'answer') {
      addMessage('assistant', result.faq.answer);
      if (result.relatedFaqs.length) {
        const answerId = nextId.current - 1;
        setMessages((current) => current.map((item) =>
          item.id === answerId
            ? { ...item, relatedQuestionIds: result.relatedFaqs.map((faq) => faq.id) }
            : item,
        ));
      }
      return;
    }

    if (result.type === 'clarify') {
      addMessage('assistant', 'Có một vài chủ đề gần với từ khóa của bạn. Chọn câu hỏi phù hợp:');
      const answerId = nextId.current - 1;
      setMessages((current) => current.map((item) =>
        item.id === answerId
          ? { ...item, relatedQuestionIds: result.faqs.map((faq) => faq.id) }
          : item,
      ));
      return;
    }

    if (result.type === 'no-match') {
      sendingRef.current = true;
      setIsSending(true);
      try {
        const context = await getCurrentProductContext(location.pathname, location.search);
        const response = await sendSupportMessage(text, context);
        addMessage('assistant', response.reply);
      } catch (error) {
        addMessage('error', getErrorDetails(error));
      } finally {
        sendingRef.current = false;
        setIsSending(false);
      }
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = message.trim();
    void handleFaqQuestion(text);
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <div className="nx-support-chat">
      {isOpen && (
        <section
          className="nx-support-chat__panel"
          role="dialog"
          aria-modal="false"
          aria-label="Nexus AI Support"
        >
          <header className="nx-support-chat__header">
            <span className="nx-support-chat__avatar" aria-hidden="true">
              <i className="bi bi-stars" />
            </span>
            <div className="nx-support-chat__heading">
              <strong>Nexus AI Support</strong>
              <span>Trợ lý hỗ trợ người mua và người bán</span>
            </div>
            <button
              className="nx-support-chat__close"
              type="button"
              aria-label="Đóng khung chat"
              onClick={() => setIsOpen(false)}
            >
              <i className="bi bi-x-lg" aria-hidden="true" />
            </button>
          </header>

          <div className="nx-support-chat__messages" aria-live="polite">
            {messages.map((item) => (
              <div className="nx-support-chat__message-wrap" key={item.id}>
                <div
                  className={`nx-support-chat__message nx-support-chat__message--${item.kind}`}
                  role={item.kind === 'error' ? 'alert' : undefined}
                >
                  {item.text}
                </div>
                {item.relatedQuestionIds?.length ? (
                  <div className="nx-support-chat__related" aria-label="Câu hỏi gợi ý">
                    {item.relatedQuestionIds.map((id) => {
                      const faq = FAQ_DATA.find((entry) => entry.id === id);
                      return faq ? (
                        <button
                          className="nx-support-chat__chip"
                          type="button"
                          key={faq.id}
                          disabled={isSending}
                          onClick={() => void handleFaqQuestion(faq.question)}
                        >
                          {faq.question}
                        </button>
                      ) : null;
                    })}
                  </div>
                ) : null}
              </div>
            ))}
            <div ref={messagesEndRef} />
            <div className="nx-support-chat__quick-questions" aria-label="Câu hỏi thường gặp">
              {quickQuestionGroups.map((group) => (
                <section className="nx-support-chat__quick-group" key={group.id}>
                  <h2>{group.title}</h2>
                  <div className="nx-support-chat__related">
                    {group.items.map((faq) => (
                      <button
                        className="nx-support-chat__chip"
                        type="button"
                        key={faq.id}
                        disabled={isSending}
                        onClick={() => void handleFaqQuestion(faq.question)}
                      >
                        {faq.question}
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
            {isSending && (
              <div className="nx-support-chat__message nx-support-chat__message--assistant" role="status">
                Đang chờ phản hồi…
              </div>
            )}
            {isLoadingHistory && (
              <div className="nx-support-chat__message nx-support-chat__message--assistant" role="status">
                Đang tải lịch sử chat…
              </div>
            )}
          </div>

          <form className="nx-support-chat__composer" onSubmit={handleSubmit}>
            <label className="nx-support-chat__sr-only" htmlFor="nx-support-chat-input">
              Nhập câu hỏi
            </label>
            <textarea
              id="nx-support-chat-input"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Nhập câu hỏi của bạn…"
              maxLength={2000}
              rows={2}
              disabled={isSending}
            />
            <button
              className="nx-support-chat__send"
              type="submit"
              aria-label="Gửi tin nhắn"
              disabled={!message.trim() || isSending}
            >
              <i className="bi bi-send-fill" aria-hidden="true" />
            </button>
          </form>
          <p className="nx-support-chat__hint">FAQ trả lời tức thì · Câu hỏi khác được chuyển đến Gemini · Shift+Enter xuống dòng</p>
        </section>
      )}

      <button
        className="nx-support-chat__toggle"
        type="button"
        aria-label={isOpen ? 'Đóng chat hỗ trợ' : 'Mở chat hỗ trợ'}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <i className={`bi ${isOpen ? 'bi-x-lg' : 'bi-chat-dots-fill'}`} aria-hidden="true" />
        {!isOpen && <span>Hỗ trợ</span>}
      </button>
    </div>
  );
}
