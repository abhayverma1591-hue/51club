import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Copy, Check, X, Send, ImagePlus, ExternalLink } from 'lucide-react';
import { api } from '../services/api';
import type { AccountSummary } from '../shared/financeTypes';

interface AiSupportChatPageProps {
  account: AccountSummary | null;
  onBack: () => void;
  showToast: (msg: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  imagePreviewUrl?: string;
  showTelegramCard?: boolean;
  isError?: boolean;
  timestamp: string;
}

interface PendingScreenshot {
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  base64: string;
  previewUrl: string;
  fileName: string;
}

const TELEGRAM_HANDLE = '@csrega';
const TELEGRAM_URL = 'https://t.me/csrega';

function formatTimeNow(): string {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const AiAssistantAvatarSvg: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="ai247AvatarGrad" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f9593b" />
        <stop offset="100%" stopColor="#f9593b" />
      </linearGradient>
    </defs>
    <circle cx="18" cy="18" r="17" fill="url(#ai247AvatarGrad)" />
    <path
      d="M10.5 18.5v-1.2a7.5 7.5 0 0 1 15 0v1.2"
      stroke="#ffffff"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <rect x="8.5" y="16.5" width="3.2" height="5.6" rx="1.6" fill="#ffffff" />
    <rect x="24.3" y="16.5" width="3.2" height="5.6" rx="1.6" fill="#ffffff" />
    <path
      d="M18 11.8l1.2 2.9 2.9 1.2-2.9 1.2L18 20l-1.2-2.9-2.9-1.2 2.9-1.2L18 11.8z"
      fill="#ffe066"
    />
    <path
      d="M25.5 22.2c0 2-1.8 3.1-4.5 3.3h-2"
      stroke="#f9593b"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <circle cx="18" cy="25.5" r="1.4" fill="#ffffff" />
  </svg>
);

const TelegramSvgIcon: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = '#ffffff',
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M20.665 3.717l-17.73 6.837c-1.21.486-1.203 1.161-.222 1.462l4.552 1.42 10.532-6.645c.498-.303.953-.14.579.192l-8.533 7.701-.314 4.692c.46 0 .663-.211.921-.46l2.211-2.15 4.599 3.397c.848.467 1.457.227 1.668-.785l3.019-14.228c.309-1.239-.473-1.8-1.282-1.434z"
      fill={color}
    />
  </svg>
);

const ShieldCheckSvg: React.FC = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path
      d="M12 2.5L4.5 5.6v5.8c0 5 3.2 9.4 7.5 10.6 4.3-1.2 7.5-5.6 7.5-10.6V5.6L12 2.5z"
      stroke="#f9593b"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M8.8 12.2l2.2 2.2 4.4-4.6"
      stroke="#f9593b"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

async function compressScreenshotForChat(file: File): Promise<PendingScreenshot> {
  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
  if (!allowed.has(file.type.toLowerCase())) {
    throw new Error('Only JPG, PNG, or WEBP screenshots are supported.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image is too large. Please pick a screenshot under 15MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = dataUrl;
  });

  const maxDim = 1280;
  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxDim || height > maxDim) {
    const scale = maxDim / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not process screenshot image.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.84);
  const base64 = jpegDataUrl.replace(/^data:image\/jpeg;base64,/, '');

  return {
    mimeType: 'image/jpeg',
    base64,
    previewUrl: jpegDataUrl,
    fileName: file.name || 'screenshot.jpg',
  };
}

const QUICK_PROMPTS = [
  { label: 'Deposit Pending / Verify', text: 'Mera deposit pending ya fasa hua hai, mera UID check karke batao kya karna hai?' },
  { label: 'Withdrawal Problem', text: 'Mere account me withdrawal problem aa rahi hai, please check karke steps batao.' },
  { label: 'I want Customer Service', text: 'I want customer service online agent.' },
  { label: 'Gift Code Issue', text: 'Gift code claim nahi ho raha, kya requirement hai?' },
  { label: 'Game Launch Help', text: 'Game open ya load hone me issue aa raha hai, kaise fix karu?' },
];

export const AiSupportChatPage: React.FC<AiSupportChatPageProps> = ({
  account,
  onBack,
  showToast,
}) => {
  const [language, setLanguage] = useState<'hinglish' | 'en'>('hinglish');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome_msg',
      role: 'model',
      timestamp: formatTimeNow(),
      showTelegramCard: true,
      text: account?.uid
        ? `Namaste! Main aapka 24/7 AI Assistant hoon (UID: ${account.uid}).\n\nAap mujhse yahan Hinglish ya English me apni game, deposit, withdrawal ya account problem pooch sakte hain — ya payment screenshot bhej sakte hain, main use read karke step-by-step guide karunga.\n\nAgar aapko live customer service agent se baat karni hai, to aap Telegram ${TELEGRAM_HANDLE} par bhi connect kar sakte hain.`
        : `Welcome! Main aapka 24/7 AI Assistant hoon.\n\nAap yahan Hinglish ya English me DMX CLUB games, deposit, withdrawal ya account ke baare me pooch sakte hain aur screenshot bhi bhej sakte hain.\n\nAgar aap live customer service agent se baat karna chahte hain, to Telegram ${TELEGRAM_HANDLE} par direct open karein.`,
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [pendingImage, setPendingImage] = useState<PendingScreenshot | null>(null);
  const [sending, setSending] = useState(false);
  const [copiedTelegram, setCopiedTelegram] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleCopyTelegram = () => {
    navigator.clipboard
      ?.writeText(TELEGRAM_HANDLE)
      .then(() => {
        setCopiedTelegram(true);
        showToast(`Copied ${TELEGRAM_HANDLE}`);
        setTimeout(() => setCopiedTelegram(false), 1800);
      })
      .catch(() => {
        showToast(TELEGRAM_HANDLE);
      });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const processed = await compressScreenshotForChat(file);
      setPendingImage(processed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to attach screenshot');
    }
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText !== undefined ? overrideText : inputText).trim();
    const imageToSend = overrideText !== undefined ? null : pendingImage;

    if ((!textToSend && !imageToSend) || sending) return;

    const userMsg: ChatMessage = {
      id: `user_${Date.now()}`,
      role: 'user',
      text: textToSend || 'Screenshot attached for inspection',
      imagePreviewUrl: imageToSend?.previewUrl,
      timestamp: formatTimeNow(),
    };

    const historyPayload = messages
      .filter((m) => m.id !== 'welcome_msg' && !m.isError)
      .slice(-10)
      .map((m) => ({
        role: m.role,
        text: m.text,
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (overrideText === undefined) {
      setInputText('');
      setPendingImage(null);
    }
    setSending(true);

    try {
      const res = await api.chatSupportAi({
        message: textToSend,
        history: historyPayload,
        image: imageToSend
          ? { mimeType: imageToSend.mimeType, base64: imageToSend.base64 }
          : null,
        language,
      });

      const assistantMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        role: 'model',
        text: res.reply,
        showTelegramCard: res.showTelegramCard,
        timestamp: formatTimeNow(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errText =
        err instanceof Error
          ? err.message
          : 'AI Assistant could not respond right now. Please try again or contact @csrega.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'model',
          text: errText,
          showTelegramCard: true,
          isError: true,
          timestamp: formatTimeNow(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const renderTelegramCard = () => (
    <div className="mt-2.5 rounded-[10px] border border-[#ffd8c9] bg-[#fff4ef] p-2.5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-8 h-8 rounded-full bg-[#f9593b] flex items-center justify-center shrink-0 shadow-sm">
          <TelegramSvgIcon size={16} color="#ffffff" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#5b6274] leading-tight">
            Official Telegram Support
          </p>
          <p className="text-[13px] font-bold text-[#1f2433] truncate">{TELEGRAM_HANDLE}</p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleCopyTelegram}
          aria-label="Copy Telegram username"
          className="h-8 px-2.5 rounded-[8px] bg-white border border-[#ffd8c9] text-[#f9593b] text-[11.5px] font-semibold inline-flex items-center gap-1 active:scale-95 transition-transform focus:outline-none"
        >
          {copiedTelegram ? <Check className="w-3.5 h-3.5 text-[#16a34a]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedTelegram ? 'Copied' : 'Copy'}</span>
        </button>

        <a
          href={TELEGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="h-8 px-3 rounded-[8px] bg-[#f9593b] hover:bg-[#f9593b] text-white text-[12px] font-semibold inline-flex items-center gap-1 shadow-sm active:scale-95 transition-all"
        >
          <span>Open</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-[#fff4ef]">
      <div className="w-full max-w-[430px] h-dvh bg-[#fff4ef] text-[#1f2433] flex flex-col relative shadow-xl">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-[#ffd8c9] px-2.5 h-[54px] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Customer Service"
              className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#fff4ef] text-[#1f2433] active:scale-95 transition-transform shrink-0 focus:outline-none"
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.2]" />
            </button>

            <AiAssistantAvatarSvg size={32} />

            <div className="min-w-0">
              <h1 className="text-[14.5px] font-semibold text-[#1f2433] leading-tight truncate">
                Customer service 24/7
              </h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-[#18b660] shrink-0" />
                <span className="text-[11px] font-medium text-[#5b6274] truncate">
                  AI Assistant · 24/7 Online
                </span>
              </div>
            </div>
          </div>

          <a
            href={TELEGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 px-2.5 rounded-[8px] bg-[#fff4ef] border border-[#ffd8c9] text-[#f9593b] text-[11.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 hover:bg-[#fff4ef] active:scale-95 transition-all"
          >
            <TelegramSvgIcon size={13} color="#0077e6" />
            <span>{TELEGRAM_HANDLE}</span>
          </a>
        </header>

        {/* Read-only UID Context & Language Bar */}
        <div className="bg-[#fff4ef] border-b border-[#ffd8c9] px-3 py-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShieldCheckSvg />
            <span className="text-[11.5px] font-medium text-[#f9593b] truncate">
              {account?.uid
                ? `UID ${account.uid} · Read-only check active`
                : 'Guest Mode · Log in for UID check'}
            </span>
          </div>

          <div className="flex items-center bg-white rounded-[7px] border border-[#ffd8c9] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setLanguage('hinglish')}
              className={`px-2 py-0.5 rounded-[5px] text-[11px] font-semibold transition-colors ${
                language === 'hinglish'
                  ? 'bg-[#f9593b] text-white'
                  : 'text-[#5b6274] hover:text-[#1f2433]'
              }`}
            >
              Hinglish
            </button>
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2 py-0.5 rounded-[5px] text-[11px] font-semibold transition-colors ${
                language === 'en'
                  ? 'bg-[#f9593b] text-white'
                  : 'text-[#5b6274] hover:text-[#1f2433]'
              }`}
            >
              English
            </button>
          </div>
        </div>

        {/* Scrollable Chat Thread */}
        <div className="flex-1 overflow-y-auto px-3 py-3.5 space-y-3.5">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="shrink-0 mb-1">
                    <AiAssistantAvatarSvg size={28} />
                  </div>
                )}

                <div
                  className={`max-w-[84%] rounded-[14px] px-3.5 py-2.5 shadow-[0_1px_6px_rgba(24,39,75,0.06)] ${
                    isUser
                      ? 'bg-[#f9593b] text-white rounded-br-[4px]'
                      : msg.isError
                      ? 'bg-[#fff5f5] border border-[#fecaca] text-[#991b1b] rounded-bl-[4px]'
                      : 'bg-white border border-[#ffd8c9] text-[#1f2433] rounded-bl-[4px]'
                  }`}
                >
                  {msg.imagePreviewUrl && (
                    <div className="mb-2 rounded-[8px] overflow-hidden border border-white/25 bg-black/10">
                      <img
                        src={msg.imagePreviewUrl}
                        alt="Uploaded screenshot"
                        className="w-full max-h-[210px] object-contain block"
                      />
                    </div>
                  )}

                  <p className="text-[13px] leading-[1.52] whitespace-pre-wrap break-words">
                    {msg.text}
                  </p>

                  {!isUser && msg.showTelegramCard && renderTelegramCard()}

                  <div
                    className={`mt-1.5 text-[10px] tabular-nums ${
                      isUser ? 'text-white/75 text-right' : 'text-[#6d7485] text-right'
                    }`}
                  >
                    {msg.timestamp}
                  </div>
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="flex items-end gap-2 justify-start">
              <div className="shrink-0 mb-1">
                <AiAssistantAvatarSvg size={28} />
              </div>
              <div className="bg-white border border-[#ffd8c9] rounded-[14px] rounded-bl-[4px] px-4 py-3 shadow-sm">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#f9593b] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-2 h-2 rounded-full bg-[#f9593b] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-2 h-2 rounded-full bg-[#f9593b] animate-bounce" />
                  <span className="ml-1.5 text-[11.5px] font-medium text-[#6d7485]">
                    Checking...
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Quick-tap Support Topics */}
          {messages.length <= 2 && !sending && (
            <div className="pt-1">
              <p className="text-[11px] font-semibold text-[#6d7485] uppercase tracking-wide mb-2 px-0.5">
                Quick Help Topics
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => handleSend(item.text)}
                    className="px-2.5 py-1.5 rounded-[8px] bg-white border border-[#ffd8c9] text-[#f9593b] text-[12px] font-medium hover:bg-[#fff4ef] active:scale-[0.98] transition-all text-left shadow-[0_1px_3px_rgba(30,73,140,0.05)]"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Bottom Composer */}
        <div className="bg-white border-t border-[#ffd8c9] px-3 pt-2.5 pb-3 shrink-0">
          {pendingImage && (
            <div className="mb-2 p-2 rounded-[10px] bg-[#fff4ef] border border-[#ffd8c9] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={pendingImage.previewUrl}
                  alt="Screenshot preview"
                  className="w-11 h-11 rounded-[6px] object-cover border border-[#f0e4dd] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold text-[#1f2433] truncate">
                    {pendingImage.fileName}
                  </p>
                  <p className="text-[11px] text-[#5b6274]">
                    Screenshot ready to inspect
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPendingImage(null)}
                aria-label="Remove screenshot"
                className="w-7 h-7 rounded-full bg-white border border-[#ffd8c9] flex items-center justify-center text-[#6d7485] hover:text-[#dc2626] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={sending}
              aria-label="Attach screenshot"
              title="Send Screenshot"
              className="w-10 h-10 rounded-[10px] bg-[#fff4ef] border border-[#ffd8c9] text-[#f9593b] flex items-center justify-center shrink-0 hover:bg-[#fff4ef] active:scale-95 transition-all disabled:opacity-50"
            >
              <ImagePlus className="w-5 h-5" />
            </button>

            <div className="flex-1 bg-[#fff4ef] border border-[#ffd8c9] rounded-[11px] px-3 py-2 focus-within:border-[#f9593b] focus-within:bg-white transition-colors">
              <textarea
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
                placeholder={
                  language === 'hinglish'
                    ? 'Apni problem likhein ya screenshot bhejein...'
                    : 'Describe your game or deposit issue...'
                }
                maxLength={1500}
                disabled={sending}
                className="w-full bg-transparent text-[13.5px] text-[#1f2433] placeholder:text-[#6d7485] resize-none max-h-[84px] focus:outline-none leading-[1.35]"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={sending || (!inputText.trim() && !pendingImage)}
              aria-label="Send message"
              className="w-10 h-10 rounded-[10px] bg-[#f9593b] hover:bg-[#f9593b] text-white flex items-center justify-center shrink-0 shadow-[0_4px_12px_rgba(249,89,59,0.28)] active:scale-95 transition-all disabled:opacity-45 disabled:shadow-none"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>

          <p className="mt-1.5 text-[10.5px] text-[#6d7485] text-center leading-snug">
            AI Assistant provides read-only game &amp; order guidance only. For manual help, message Telegram {TELEGRAM_HANDLE}.
          </p>
        </div>
      </div>
    </div>
  );
};
