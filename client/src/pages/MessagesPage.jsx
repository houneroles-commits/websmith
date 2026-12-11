import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Send,
  Paperclip,
  CheckCheck,
  Flag,
  MessageSquare,
  Search,
  Smile,
  ExternalLink,
} from 'lucide-react';
import { Button, Card, EmptyState, Badge, StatusPill } from '../components/UI.jsx';
import { apiRequest, uploadFile } from '../lib/api.js';
import { useApp } from '../context/AppContext.jsx';
import { formatDateTime, formatMoney } from '../lib/format.js';

const QUICK_EMOJIS = ['👍', '🚀', '✅', '🎉', '🔥', '👀', '🙏', '💡'];

export function MessagesPage() {
  const { conversationId: routeConvoId } = useParams();
  const { user, onlineUsers, sendTyping, currency, currencies, pushToast } = useApp();
  const [conversations, setConversations] = useState([]);
  const [searchConvo, setSearchConvo] = useState('');
  const [activeId, setActiveId] = useState(routeConvoId || '');
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [showEmoji, setShowEmoji] = useState(false);
  const [otherTyping, setOtherTyping] = useState(false);
  const bottomRef = useRef(null);
  const typingTimerRef = useRef(null);

  const loadConversations = async () => {
    const data = await apiRequest('/api/chat/conversations');
    const list = data.conversations || [];
    setConversations(list);
    if (!activeId && list.length > 0) {
      setActiveId(routeConvoId || list[0].id);
    }
  };

  const loadMessages = async (id) => {
    if (!id) return;
    const data = await apiRequest(`/api/chat/conversations/${id}/messages`);
    setMessages(data.messages || []);
    await apiRequest(`/api/chat/conversations/${id}/read`, { method: 'POST' });
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (routeConvoId) setActiveId(routeConvoId);
  }, [routeConvoId]);

  useEffect(() => {
    if (activeId) loadMessages(activeId);
  }, [activeId]);

  useEffect(() => {
    const onMsg = (e) => {
      if (e.detail.conversation_id === activeId) {
        loadMessages(activeId);
      } else {
        loadConversations();
      }
    };
    const onReceipt = (e) => {
      if (e.detail.conversationId === activeId) loadMessages(activeId);
    };
    const onTyping = (e) => {
      if (e.detail.conversationId === activeId && e.detail.userId !== user?.id) {
        setOtherTyping(e.detail.isTyping);
      }
    };
    window.addEventListener('ws:chat_message', onMsg);
    window.addEventListener('ws:read_receipt', onReceipt);
    window.addEventListener('ws:typing', onTyping);
    return () => {
      window.removeEventListener('ws:chat_message', onMsg);
      window.removeEventListener('ws:read_receipt', onReceipt);
      window.removeEventListener('ws:typing', onTyping);
    };
  }, [activeId, user?.id]);

  const activeConvo = conversations.find((c) => c.id === activeId);
  const otherUserId =
    activeConvo && user
      ? activeConvo.client_id === user.id
        ? activeConvo.developer_id
        : activeConvo.client_id
      : null;
  const isOtherOnline = otherUserId ? onlineUsers.includes(otherUserId) : false;

  const handleTypingChange = (val) => {
    setBody(val);
    if (!otherUserId || !activeId) return;
    sendTyping(activeId, otherUserId, true);
    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      sendTyping(activeId, otherUserId, false);
    }, 1500);
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await uploadFile(file);
      setAttachments((prev) => [...prev, { name: file.name, url: res.url, mime: file.type }]);
    } catch (err) {
      pushToast('Upload failed', err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!body.trim() && attachments.length === 0) return;
    const res = await apiRequest(`/api/chat/conversations/${activeId}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body: body.trim() || '(Attachment)', attachments }),
    });
    if (otherUserId) sendTyping(activeId, otherUserId, false);
    setMessages((prev) => [...prev, { ...res.message, sender_name: 'You' }]);
    setBody('');
    setAttachments([]);
    setShowEmoji(false);
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const handleFlag = async (msgId) => {
    const reason = window.prompt('Reason for flagging this message for moderation:');
    if (!reason) return;
    await apiRequest(`/api/chat/messages/${msgId}/flag`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
    pushToast('Message flagged', 'An admin will review this message.');
  };

  if (conversations.length === 0) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="No project chatrooms yet"
        description="Conversations open automatically when a client shortlists or hires a developer on a project."
      />
    );
  }

  const filteredConvos = conversations.filter((c) => {
    if (!searchConvo) return true;
    const hay = `${c.job_title} ${c.client_name} ${c.developer_name}`.toLowerCase();
    return hay.includes(searchConvo.toLowerCase());
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[78vh] min-h-[540px]">
      {/* Conversation Sidebar with Search */}
      <Card padding="p-3" className="lg:col-span-3 flex flex-col gap-2 overflow-hidden">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-3" />
          <input
            value={searchConvo}
            onChange={(e) => setSearchConvo(e.target.value)}
            placeholder="Search chats..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5">
          {filteredConvos.map((c) => {
            const peerId = c.client_id === user?.id ? c.developer_id : c.client_id;
            const peerOnline = onlineUsers.includes(peerId);
            return (
              <button
                key={c.id}
                onClick={() => setActiveId(c.id)}
                className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  c.id === activeId
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-transparent hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold truncate">{c.job_title}</span>
                  {c.unread_count > 0 && <Badge tone="accent">{c.unread_count}</Badge>}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mt-0.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      peerOnline ? 'bg-[var(--semantic-success)]' : 'bg-[var(--border-strong)]'
                    }`}
                  />
                  <span>{user?.role === 'client' ? c.developer_name : c.client_name}</span>
                </div>
                {c.last_message && (
                  <div className="text-[11px] text-[var(--text-secondary)] mt-1 truncate">
                    {c.last_message}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Main Chat Thread */}
      <Card padding="p-0" className="lg:col-span-6 flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <div>
            <div className="font-display text-base font-bold">{activeConvo?.job_title}</div>
            <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  isOtherOnline ? 'bg-[var(--semantic-success)]' : 'bg-[var(--border-strong)]'
                }`}
              />
              <span>{isOtherOnline ? 'Online' : 'Offline'}</span>
              <span>• {user?.timezone}</span>
            </div>
          </div>
          {activeConvo?.job_status && <StatusPill status={activeConvo.job_status} />}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m) => {
            if (m.is_system) {
              return (
                <div key={m.id} className="flex justify-center">
                  <div className="px-3 py-1 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-[11px] font-mono text-[var(--text-secondary)]">
                    {m.body}
                  </div>
                </div>
              );
            }

            const mine = m.sender_id === user?.id;
            const readByOther = (m.read_by || []).length > 1;
            const urlMatch = m.body?.match(/https?:\/\/[^\s]+/);

            return (
              <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                    mine
                      ? 'bg-[var(--accent)] text-[#1C1C1E]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="text-[11px] font-bold opacity-80 mb-0.5">
                    {mine ? 'You' : m.sender_name}
                  </div>
                  <div className="whitespace-pre-wrap">{m.body}</div>

                  {urlMatch && (
                    <a
                      href={urlMatch[0]}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 flex items-center gap-1.5 rounded-lg bg-black/10 px-2.5 py-1.5 text-xs underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {urlMatch[0].slice(0, 48)}
                    </a>
                  )}

                  {(m.attachments || []).length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {m.attachments.map((att, i) =>
                        att.mime?.startsWith('image/') ? (
                          <img
                            key={i}
                            src={att.url}
                            alt={att.name}
                            className="max-h-40 rounded-lg border border-black/10"
                          />
                        ) : (
                          <a
                            key={i}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="block text-xs underline font-semibold"
                          >
                            📎 {att.name || 'Attachment'}
                          </a>
                        )
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-1 text-[10px] font-mono text-[var(--text-muted)]">
                  <span>{formatDateTime(m.created_at, user?.timezone)}</span>
                  {mine && (
                    <span className="inline-flex items-center gap-0.5">
                      <CheckCheck className={`w-3 h-3 ${readByOther ? 'text-[var(--accent-text)]' : ''}`} />
                      {readByOther ? 'Read' : 'Sent'}
                    </span>
                  )}
                  {!mine && (
                    <button
                      onClick={() => handleFlag(m.id)}
                      className="hover:text-[var(--semantic-error)] cursor-pointer"
                      title="Flag message"
                    >
                      <Flag className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {otherTyping && (
            <div className="text-xs italic text-[var(--text-muted)]">Counterparty is typing...</div>
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} className="p-3 border-t border-[var(--border-subtle)] space-y-2 relative">
          {showEmoji && (
            <div className="flex gap-2 p-2 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setBody((b) => `${b}${em}`)}
                  className="text-base hover:scale-125 transition-transform cursor-pointer"
                >
                  {em}
                </button>
              ))}
            </div>
          )}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((a, i) => (
                <Badge key={i} tone="accent">{a.name}</Badge>
              ))}
            </div>
          )}
          <div className="flex items-center gap-2">
            <label className="p-2.5 rounded-xl border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer">
              <Paperclip className="w-4 h-4" />
              <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
            <button
              type="button"
              onClick={() => setShowEmoji((v) => !v)}
              className="p-2.5 rounded-xl border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              aria-label="Emoji picker"
            >
              <Smile className="w-4 h-4" />
            </button>
            <input
              value={body}
              onChange={(e) => handleTypingChange(e.target.value)}
              placeholder="Write a message..."
              className="flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-page)] px-4 py-2.5 text-sm focus:border-[var(--accent)] focus:outline-none"
            />
            <Button type="submit" disabled={uploading}>
              <Send className="w-4 h-4" />
              Send
            </Button>
          </div>
        </form>
      </Card>

      {/* Pinned Project Summary Panel */}
      <Card className="lg:col-span-3 space-y-4 h-fit">
        <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Pinned Project Summary
        </div>
        {activeConvo && (
          <div className="space-y-3">
            <div className="font-display text-lg font-bold">{activeConvo.job_title}</div>
            <StatusPill status={activeConvo.job_status} />
            <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Budget</span>
                <span className="font-mono font-bold text-[var(--accent-text)]">
                  {formatMoney(
                    activeConvo.job_budget_cents || 0,
                    activeConvo.job_currency || 'USD',
                    currency,
                    currencies
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--text-muted)]">Deadline</span>
                <span className="font-mono">
                  {formatDateTime(activeConvo.job_deadline, user?.timezone, false)}
                </span>
              </div>
            </div>
            <Link
              to={
                user?.role === 'client'
                  ? `/client/jobs/${activeConvo.job_id}`
                  : `/developer/jobs/${activeConvo.job_id}`
              }
              className="block pt-2"
            >
              <Button variant="outline" size="sm" className="w-full">
                Open Project Workspace
              </Button>
            </Link>
          </div>
        )}
      </Card>
    </div>
  );
}
