import React, { useState } from 'react';
import { ChevronLeft, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';

interface FeedbackPageProps {
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

export const FeedbackPage: React.FC<FeedbackPageProps> = ({
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const trimmedLength = message.trim().length;
  const isValid = trimmedLength >= 15 && trimmedLength <= 200;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmedLength < 15) {
      showToast('Please enter at least 15 characters');
      return;
    }
    if (trimmedLength > 200) {
      showToast('Feedback cannot exceed 200 characters');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.submitFeedback(message.trim());
      setMessage('');
      setSubmitted(true);
      showToast(res.message || 'Thank you for feedback.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit feedback');
    } finally {
      setGlobalLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Feedback</h1>
        </header>

        {/* Styled Top Feedback Banner */}
        <div className="px-3 pt-3">
          <div className="relative overflow-hidden rounded-[12px] bg-gradient-to-r from-[#ff7e52] via-[#f9593b] to-[#e04328] px-4 py-4 shadow-lg">
            <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-white/10 pointer-events-none" />
            <div className="absolute right-10 -bottom-8 w-20 h-20 rounded-full bg-white/10 pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between gap-3">
              <div>
                <div className="text-white text-[17px] font-bold tracking-tight">
                  DMX CLUB Feedback
                </div>
                <p className="mt-1 text-white/90 text-[12px] leading-[1.45] max-w-[240px]">
                  Share your suggestions or report issues to help us improve your experience.
                </p>
              </div>

              <div className="w-14 h-14 rounded-[12px] bg-white/15 backdrop-blur-sm flex items-center justify-center shrink-0">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5v-8z"
                    fill="#ffffff"
                    fillOpacity="0.95"
                  />
                  <path
                    d="M8 8h8M8 11.5h5.5"
                    stroke="#f9593b"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>
          </div>

          {submitted && (
            <div className="mt-3 rounded-[10px] bg-[#faf5f2] border border-[#22c55e]/40 px-4 py-3.5 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#22c55e] shrink-0" />
              <div>
                <div className="text-[#4ade80] text-[14px] font-semibold">
                  Thank you for feedback.
                </div>
                <div className="text-[#b8d8d0] text-[12px] mt-0.5">
                  Your message has been delivered to the DMX CLUB admin team.
                </div>
              </div>
            </div>
          )}

          {/* Feedback Input Box (15 to 200 characters) */}
          <form onSubmit={handleSubmit} className="mt-3.5 rounded-[12px] bg-[#ffffff] p-4 shadow-md">
            <div className="flex items-center justify-between mb-2.5">
              <label
                htmlFor="dmxclub-feedback-input"
                className="text-[#1f2433] text-[14px] font-semibold"
              >
                Write your feedback
              </label>
              <span
                className={`text-[12px] font-medium ${
                  trimmedLength > 0 && !isValid ? 'text-[#ff7875]' : 'text-[#6d7485]'
                }`}
              >
                {message.length} / 200
              </span>
            </div>

            <textarea
              id="dmxclub-feedback-input"
              rows={6}
              maxLength={200}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                if (submitted) setSubmitted(false);
              }}
              placeholder="Welcome to feedback, please give feedback — please describe the problem in detail (15 to 200 characters)."
              className="w-full rounded-[10px] bg-[#faf5f2] border border-[#efe3dc] p-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] leading-[1.5] resize-none focus:outline-none focus:border-[#f9593b]"
            />

            <div className="mt-2 flex items-center justify-between text-[11.5px] text-[#6d7485]">
              <span>Minimum 15 characters, maximum 200 characters</span>
              {trimmedLength > 0 && trimmedLength < 15 && (
                <span className="text-[#f59f2a]">{15 - trimmedLength} more needed</span>
              )}
            </div>

            <button
              type="submit"
              disabled={!isValid}
              className={`mt-5 w-full h-[44px] rounded-full text-[15px] font-semibold tracking-wide transition-all focus:outline-none ${
                isValid
                  ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-lg active:scale-[0.99]'
                  : 'bg-[#fff4ef] text-[#6d7485] cursor-not-allowed'
              }`}
            >
              Submit
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
