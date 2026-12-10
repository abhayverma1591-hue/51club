import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  ArrowRight,
  MoreHorizontal,
  Send,
  Paperclip,
  X,
} from 'lucide-react';
import { RectangularRefreshIcon } from './SharedIcons';
import { api } from '../services/api';
import type {
  AccountSummary,
  SupportChatMessage,
  SupportChatSession,
} from '../shared/financeTypes';

interface OnlineServiceChatPageProps {
  account: AccountSummary | null;
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const SupportAgentBadge: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="relative flex items-center shrink-0">
    {/* Overlapping twin circles matching screenshot */}
    <div
      className={`relative flex items-center ${compact ? 'w-[44px] h-[34px]' : 'w-[58px] h-[42px]'}`}
    >
      <div
        className={`${
          compact ? 'w-[30px] h-[30px]' : 'w-[38px] h-[38px]'
        } rounded-full bg-[#faf5f2] border border-[#3a3d45] flex items-center justify-center shadow-md z-10`}
      >
        <span
          className={`${
            compact ? 'text-[7px]' : 'text-[8.5px]'
          } font-extrabold italic tracking-tight text-[#1f2433]`}
        >
          <span className="text-[#f9593b]">DMX</span>CLUB
        </span>
      </div>
      <div
        className={`${
          compact ? 'w-[28px] h-[28px] -ml-3.5' : 'w-[36px] h-[36px] -ml-4'
        } rounded-full bg-[#faf5f2] border border-[#2d3038] flex items-center justify-center`}
      >
        <span
          className={`${
            compact ? 'text-[6px]' : 'text-[7px]'
          } font-bold italic text-white/80`}
        >
          DMX CLUB
        </span>
      </div>
      {/* Live online status indicator */}
      <span
        className={`absolute ${
          compact ? 'right-1 top-0 w-2.5 h-2.5' : 'right-1.5 top-0 w-3 h-3'
        } rounded-full bg-[#2dd48f] border-2 border-[#242526] z-20`}
      />
    </div>
  </div>
);

export const OnlineServiceChatPage: React.FC<OnlineServiceChatPageProps> = ({
  account,
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [step, setStep] = useState<'uid_form' | 'chat'>('uid_form');
  const [uidInput, setUidInput] = useState(account?.uid || '');
  const [activeUid, setActiveUid] = useState('');
  const [chatSession, setChatSession] = useState<SupportChatSession | null>(null);
  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [draftText, setDraftText] = useState('');
  const [pendingAttachment, setPendingAttachment] = useState<{
    url: string;
    fileName: string;
  } | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (account?.uid && !uidInput) {
      setUidInput(account.uid);
    }
  }, [account?.uid, uidInput]);

  useEffect(() => {
    if (step !== 'chat') return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, step]);

  // Poll Cloud SQL-backed support chat API so admin replies appear live without Firestore
  useEffect(() => {
    if (step !== 'chat' || !activeUid) return;
    let cancelled = false;

    const pollMessages = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const res = await api.getSupportChatMessages(activeUid);
        if (!cancelled && res.chat) setChatSession(res.chat);
        if (!cancelled && Array.isArray(res.messages) && res.messages.length > 0) {
          setMessages(res.messages);
        }
      } catch {
        // Ignore transient polling errors
      }
    };

    const timer = window.setInterval(pollMessages, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [step, activeUid]);

  const handleStartChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) {
      showToast('Please log in to your account to access live support chat');
      return;
    }
    const cleanUid = (uidInput || account.uid || '').replace(/\D/g, '').trim();
    if (!/^[0-9]{6,12}$/.test(cleanUid)) {
      showToast('Please enter a valid UID (6 to 12 digits)');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.startSupportChat(cleanUid);
      setActiveUid(res.chat.uid || cleanUid);
      setChatSession(res.chat);
      setMessages(res.messages || []);
      setStep('chat');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to start chat right now');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleRefreshMessages = async () => {
    if (!activeUid) return;
    try {
      const res = await api.getSupportChatMessages(activeUid);
      if (res.chat) setChatSession(res.chat);
      setMessages(res.messages || []);
      showToast('Chat refreshed');
    } catch {
      showToast('Failed to refresh messages');
    }
  };

  const handleAttachPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Only image files are supported in chat');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      showToast('Image size must be under 15MB');
      return;
    }

    setGlobalLoading(true);
    try {
      const uploaded = await api.uploadSupportFile(file, 'photo');
      setPendingAttachment({ url: uploaded.url, fileName: uploaded.fileName });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to upload image');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUid || isSending) return;
    const text = draftText.trim();
    if (!text && !pendingAttachment) return;

    setIsSending(true);
    try {
      const res = await api.sendSupportChatMessage(activeUid, {
        text,
        attachmentUrl: pendingAttachment?.url || '',
        attachmentName: pendingAttachment?.fileName || '',
      });
      setDraftText('');
      setPendingAttachment(null);
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setIsSending(false);
    }
  };

  // =========================================================================
  // STEP 1: DARK PRE-CHAT UID FORM (Matching Screenshot_20261120_072114)
  // =========================================================================
  if (step === 'uid_form') {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#18191a] overflow-y-auto">
        <div className="w-full max-w-[430px] min-h-dvh bg-[#18191a] text-white flex flex-col relative">
          {/* Top Bar */}
          <header className="h-[52px] px-3.5 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Self Service Center"
              className="w-9 h-9 rounded-full flex items-center justify-center text-white/85 hover:bg-white/10 active:scale-95 transition-all focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <span className="text-[14.5px] font-medium text-white/90">Customer Support</span>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowOptionsMenu((v) => !v)}
                aria-label="More options"
                className="w-9 h-9 rounded-full bg-[#2c2d30] hover:bg-[#383a3e] flex items-center justify-center text-white/90 active:scale-95 transition-all focus:outline-none"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
              {showOptionsMenu && (
                <div className="absolute right-0 mt-1.5 w-44 rounded-[12px] bg-[#2a2b2e] border border-[#3e4046] shadow-xl py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setShowOptionsMenu(false);
                      onBack();
                    }}
                    className="w-full px-3.5 py-2 text-left text-[13px] text-white/90 hover:bg-white/10"
                  >
                    Return to Self Service
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* Center Content */}
          <div className="flex-1 flex flex-col items-center px-5 pt-4 pb-10">
            {/* Support Agent Floating Pill Card */}
            <div className="rounded-[18px] bg-[#242526] border border-[#323438] px-4 py-3 flex items-center gap-3 shadow-lg">
              <SupportAgentBadge />
              <div className="pr-1">
                <div className="text-white text-[15px] font-semibold leading-tight">
                  DMX CLUB support09
                </div>
                <div className="text-[#9ca3af] text-[12.5px] leading-snug mt-0.5">
                  Product Expert
                </div>
              </div>
            </div>

            {/* Main Pre-Chat Form Card with floating top-left blue user icon */}
            <div className="w-full mt-7 pl-5 pr-1 relative">
              {/* Floating blue circular user avatar outside top-left edge */}
              <div className="absolute left-0 top-0 w-[26px] h-[26px] rounded-full bg-[#f9593b] flex items-center justify-center shadow-md">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="8.5" r="3.8" fill="#ffffff" />
                  <path
                    d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6"
                    fill="#ffffff"
                  />
                </svg>
              </div>

              <form
                onSubmit={handleStartChat}
                className="w-full rounded-[16px] bg-[#242526] border border-[#323438] px-5 pt-6 pb-5 shadow-xl"
              >
                <p className="text-white text-[15px] leading-[1.45] font-normal">
                  Welcome to DMX CLUB! Please fill in the form below before starting the chat.
                </p>

                <div className="mt-6">
                  <label
                    htmlFor="online-support-uid"
                    className="block text-white/95 text-[14.5px] font-normal tracking-wide mb-2.5"
                  >
                    DMX CLUB ID:
                  </label>
                  <input
                    id="online-support-uid"
                    type="text"
                    inputMode="numeric"
                    value={uidInput}
                    onChange={(e) => setUidInput(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="Enter your UID"
                    autoFocus
                    className="w-full h-[46px] rounded-[8px] bg-[#2c2d30] border border-[#4a4c52] focus:border-[#f9593b] px-3.5 text-white text-[15px] placeholder-[#6b7280] focus:outline-none transition-colors"
                  />

                  {account?.uid && uidInput !== account.uid && (
                    <button
                      type="button"
                      onClick={() => setUidInput(account.uid)}
                      className="mt-2 text-[12px] text-[#f9593b] hover:text-[#f9593b] transition-colors focus:outline-none"
                    >
                      Use my account UID ({account.uid})
                    </button>
                  )}
                </div>

                {/* Bottom Row: 1/2 circular progress ring + blue right arrow button */}
                <div className="mt-10 flex items-center justify-between">
                  {/* Circular 1/2 progress SVG ring */}
                  <div className="relative w-[42px] h-[42px] flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        stroke="#3e4044"
                        strokeWidth="3"
                      />
                      <circle
                        cx="22"
                        cy="22"
                        r="18"
                        fill="none"
                        stroke="#34c77b"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeDasharray="113.1"
                        strokeDashoffset="56.55"
                      />
                    </svg>
                    <span className="absolute text-[12.5px] font-medium text-white/90 tabular-nums">
                      1/2
                    </span>
                  </div>

                  {/* Blue Next Arrow Submit Button */}
                  <button
                    type="submit"
                    aria-label="Start live chat"
                    className="w-[46px] h-[46px] rounded-full bg-[#f9593b] hover:bg-[#f9593b] active:scale-95 text-white flex items-center justify-center shadow-lg transition-all focus:outline-none"
                  >
                    <ArrowRight className="w-5 h-5 stroke-[2.3]" />
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Subtle Bottom Caption */}
          <div className="py-5 text-center text-[12px] text-[#7a7d85]">
            DMX CLUB Online Customer Support
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEP 2: LIVE SUPPORT CHAT ROOM (UID auto-sent, persisted for Admin Panel)
  // =========================================================================
  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-[#18191a]">
      <div className="w-full max-w-[430px] h-dvh bg-[#18191a] text-white flex flex-col">
        {/* Chat Header */}
        <header className="bg-[#242526] border-b border-[#323438] px-3 py-2.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-9 h-9 rounded-full flex items-center justify-center text-white/90 hover:bg-white/10 active:scale-95 transition-all shrink-0 focus:outline-none"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <SupportAgentBadge compact />
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-white truncate">
                DMX CLUB support09
              </div>
              <div className="text-[11px] text-[#9ca3af] truncate tabular-nums">
                Product Expert · UID {activeUid}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefreshMessages}
            aria-label="Refresh chat"
            className="w-9 h-9 rounded-full bg-[#2e3034] hover:bg-[#3a3c42] flex items-center justify-center text-white/85 shrink-0 focus:outline-none"
          >
            <RectangularRefreshIcon className="w-[18px] h-[14px]" />
          </button>
        </header>

        {/* Connection Notice Bar */}
        <div className="bg-[#1e2126] border-b border-[#2b2d33] px-4 py-2 text-[11.5px] text-[#9ca3af] flex items-center justify-between shrink-0">
          <span>
            Status:{' '}
            <strong className="text-[#f9593b] font-medium">
              {chatSession?.status === 'resolved'
                ? 'Resolved'
                : 'Connected · Waiting for Specialist'}
            </strong>
          </span>
          <span className="tabular-nums text-[11px] text-[#7a7f8a]">ID: {activeUid}</span>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-3.5 py-4 flex flex-col gap-3">
          {messages.map((msg) => {
            if (msg.sender === 'system') {
              return (
                <div key={msg.id} className="flex justify-center my-1">
                  <div className="max-w-[88%] rounded-[12px] bg-[#24262b] border border-[#33363e] px-3.5 py-2.5 text-[12px] text-[#4a5163] leading-[1.5] text-center">
                    {msg.text}
                  </div>
                </div>
              );
            }

            const isUser = msg.sender === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                {!isUser && (
                  <span className="text-[11px] text-[#9ca3af] mb-1 ml-1">
                    DMX CLUB support09
                  </span>
                )}
                <div
                  className={`max-w-[82%] rounded-[16px] px-3.5 py-2.5 text-[13.5px] leading-[1.45] break-words shadow-sm ${
                    isUser
                      ? 'bg-[#f9593b] text-white rounded-br-[4px]'
                      : 'bg-[#2a2c31] text-white/95 border border-[#393c44] rounded-bl-[4px]'
                  }`}
                >
                  {msg.attachmentUrl && (
                    <a
                      href={msg.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block mb-2 overflow-hidden rounded-[10px] border border-white/15"
                    >
                      <img
                        src={msg.attachmentUrl}
                        alt={msg.attachmentName || 'Attachment'}
                        className="max-w-full max-h-[200px] object-cover"
                      />
                    </a>
                  )}
                  {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}
                </div>
                {msg.createdAt && (
                  <span className="text-[10.5px] text-[#787d88] mt-1 px-1 tabular-nums">
                    {msg.createdAt.length > 10 ? msg.createdAt.slice(11, 16) : msg.createdAt}
                  </span>
                )}
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Pending Attachment Preview */}
        {pendingAttachment && (
          <div className="px-3.5 py-2 bg-[#222429] border-t border-[#323438] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={pendingAttachment.url}
                alt={pendingAttachment.fileName}
                className="w-10 h-10 rounded-[6px] object-cover border border-[#3f424a]"
              />
              <span className="text-[12px] text-white/85 truncate">
                {pendingAttachment.fileName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPendingAttachment(null)}
              aria-label="Remove attachment"
              className="p-1.5 text-[#9ca3af] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Message Composer */}
        <form
          onSubmit={handleSendMessage}
          className="bg-[#242526] border-t border-[#323438] px-3 py-2.5 flex items-center gap-2 shrink-0"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleAttachPhoto}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Attach image"
            className="w-10 h-10 rounded-full bg-[#303236] hover:bg-[#3b3d42] text-[#4a5163] flex items-center justify-center shrink-0 active:scale-95 transition-all focus:outline-none"
          >
            <Paperclip className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            placeholder="Write a message..."
            maxLength={1000}
            className="flex-1 h-[42px] rounded-full bg-[#303236] border border-[#42454c] focus:border-[#f9593b] px-4 text-[13.5px] text-white placeholder-[#8e95a3] focus:outline-none"
          />

          <button
            type="submit"
            disabled={isSending || (!draftText.trim() && !pendingAttachment)}
            aria-label="Send message"
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all focus:outline-none ${
              draftText.trim() || pendingAttachment
                ? 'bg-[#f9593b] hover:bg-[#f9593b] text-white active:scale-95'
                : 'bg-[#303236] text-[#6b7280] cursor-not-allowed'
            }`}
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
