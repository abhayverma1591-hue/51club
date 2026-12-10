import React, { useState } from 'react';
import { ChevronLeft, Eye, EyeOff } from 'lucide-react';
import { api } from '../services/api';

interface ChangePasswordPageProps {
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const BlueLockIcon: React.FC = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="shrink-0" aria-hidden="true">
    <rect x="4" y="10" width="16" height="11" rx="3" fill="#f9593b" />
    <path
      d="M8 10V7a4 4 0 0 1 8 0v3"
      stroke="#ff9472"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <circle cx="12" cy="15.5" r="1.4" fill="#ffffff" />
  </svg>
);

export const ChangePasswordPage: React.FC<ChangePasswordPageProps> = ({
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPassword.trim()) {
      showToast('Please enter your old login password');
      return;
    }
    if (newPassword.trim().length < 4) {
      showToast('New password must be at least 4 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('New password and confirm password do not match');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.changePassword({
        oldPassword,
        newPassword,
        confirmPassword,
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast(res.message || 'Password updated successfully');
      onBack();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setGlobalLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header: < | Change login password (Exact match to Screenshot 1) */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">
            Change login password
          </h1>
        </header>

        <form onSubmit={handleSubmit} className="px-4 pt-6 flex flex-col gap-5">
          {/* 1. Old / Login password */}
          <div>
            <label className="flex items-center gap-2 text-[#1f2433] text-[14px] font-normal mb-2.5">
              <BlueLockIcon />
              <span>Login password</span>
            </label>
            <div className="relative flex items-center">
              <input
                type={showOld ? 'text' : 'password'}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                placeholder="Old password"
                autoComplete="current-password"
                className="w-full h-[46px] rounded-[8px] bg-[#ffffff] pl-4 pr-11 text-[14px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
              />
              <button
                type="button"
                onClick={() => setShowOld((v) => !v)}
                aria-label="Toggle old password visibility"
                className="absolute right-3.5 text-[#6d7485] hover:text-[#f9593b] focus:outline-none"
              >
                {showOld ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
              </button>
            </div>
          </div>

          {/* 2. New login password */}
          <div>
            <label className="flex items-center gap-2 text-[#1f2433] text-[14px] font-normal mb-2.5">
              <BlueLockIcon />
              <span>New login password</span>
            </label>
            <div className="relative flex items-center">
              <input
                type={showNew ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New login password"
                autoComplete="new-password"
                className="w-full h-[46px] rounded-[8px] bg-[#ffffff] pl-4 pr-11 text-[14px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label="Toggle new password visibility"
                className="absolute right-3.5 text-[#6d7485] hover:text-[#f9593b] focus:outline-none"
              >
                {showNew ? <Eye className="w-[18px] h-[18px]" /> : <EyeOff className="w-[18px] h-[18px]" />}
              </button>
            </div>
          </div>

          {/* 3. Confirm new password (Forgot original login password explicitly removed) */}
          <div>
            <label className="flex items-center gap-2 text-[#1f2433] text-[14px] font-normal mb-2.5">
              <BlueLockIcon />
              <span>Confirm new password</span>
            </label>
            <div className="relative flex items-center">
              <input
                type={showConfirm ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                autoComplete="new-password"
                className="w-full h-[46px] rounded-[8px] bg-[#ffffff] pl-4 pr-11 text-[14px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:ring-1 focus:ring-[#f9593b]"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label="Toggle confirm password visibility"
                className="absolute right-3.5 text-[#6d7485] hover:text-[#f9593b] focus:outline-none"
              >
                {showConfirm ? (
                  <Eye className="w-[18px] h-[18px]" />
                ) : (
                  <EyeOff className="w-[18px] h-[18px]" />
                )}
              </button>
            </div>
          </div>

          {/* Save changes pill button */}
          <div className="pt-4 px-5">
            <button
              type="submit"
              className="w-full h-[44px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[15.5px] font-semibold tracking-wide shadow-lg active:scale-[0.99] transition-transform focus:outline-none"
            >
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
