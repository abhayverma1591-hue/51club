import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, X, Check } from 'lucide-react';
import { AVATAR_OPTIONS } from '../shared/financeTypes';
import type { AccountSummary } from '../shared/financeTypes';
import { api } from '../services/api';

interface UserAvatarCircleProps {
  avatarId?: string;
  size?: number;
  className?: string;
}

export const UserAvatarCircle: React.FC<UserAvatarCircleProps> = ({
  avatarId = 'avatar_1',
  size = 54,
  className = '',
}) => {
  const option = AVATAR_OPTIONS.find((a) => a.id === avatarId) || AVATAR_OPTIONS[0];
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [option.imageUrl]);

  if (!imgFailed && option.imageUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`rounded-full shrink-0 overflow-hidden border-2 border-white/30 shadow-md bg-[#faf5f2] ${className}`}
      >
        <img
          src={option.imageUrl}
          alt={option.label}
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
          loading="eager"
        />
      </div>
    );
  }

  const gradId = `avatarGrad_${option.id}_${size}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`rounded-full shrink-0 border-2 border-white/25 shadow-md ${className}`}
      aria-label="User avatar"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor={option.bgFrom} />
          <stop offset="1" stopColor={option.bgTo} />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="32" fill={`url(#${gradId})`} />
      <circle cx="32" cy="24" r="11" fill={option.accent} />
      <path
        d="M14 54c2.8-9.5 10.2-14.5 18-14.5S47.2 44.5 50 54"
        fill={option.accent}
        fillOpacity="0.92"
      />
      <circle cx="48" cy="17" r="4" fill="#ffffff" fillOpacity="0.35" />
    </svg>
  );
};

interface AvatarPickerModalProps {
  open: boolean;
  currentAvatarId?: string;
  onClose: () => void;
  onSaved: (updated: AccountSummary) => void;
  setGlobalLoading?: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  open,
  currentAvatarId = 'avatar_1',
  onClose,
  onSaved,
  setGlobalLoading,
  showToast,
}) => {
  const validCurrent =
    AVATAR_OPTIONS.find((a) => a.id === currentAvatarId)?.id || AVATAR_OPTIONS[0].id;
  const [selectedId, setSelectedId] = useState<string>(validCurrent);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedId(validCurrent);
    }
  }, [open, validCurrent]);

  if (!open) return null;

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setGlobalLoading?.(true);
    try {
      const res = await api.updateProfile({ avatarId: selectedId });
      onSaved(res.account);
      showToast('Profile picture saved');
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save profile picture');
    } finally {
      setSaving(false);
      setGlobalLoading?.(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-[2px] flex items-center justify-center px-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[360px] rounded-[16px] bg-white p-5 border border-[#efe3dc] shadow-2xl text-[#1f2433]"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#efe3dc]">
          <h3 className="text-[#1f2433] text-[15.5px] font-semibold">Choose Profile Picture</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-[#6d7485] hover:text-[#f9593b] p-0.5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active Preview */}
        <div className="mt-4 flex flex-col items-center">
          <UserAvatarCircle
            avatarId={selectedId}
            size={74}
            className="ring-2 ring-[#f9593b] ring-offset-2 ring-offset-[#222b65]"
          />
          <span className="mt-2 text-[12px] text-[#4a5163]">
            Select a profile below and tap Save
          </span>
        </div>

        {/* All Available Profile Avatars */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          {AVATAR_OPTIONS.map((opt) => {
            const isSelected = selectedId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedId(opt.id)}
                className={`relative rounded-[12px] p-3 flex flex-col items-center gap-2 border transition-all focus:outline-none active:scale-[0.98] cursor-pointer ${
                  isSelected
                    ? 'bg-[#fff4ef] border-[#f9593b] shadow-[0_0_0_1px_rgba(249,89,59,0.5)]'
                    : 'bg-[#faf5f2] border-[#efe3dc] hover:border-[#f9593b]/60'
                }`}
              >
                <UserAvatarCircle avatarId={opt.id} size={64} />
                <span className="text-[12px] font-medium text-[#f9593b]">{opt.label}</span>
                {isSelected && (
                  <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#f9593b] flex items-center justify-center shadow-sm">
                    <Check className="w-3 h-3 text-white stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Save & Cancel Buttons */}
        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="flex-1 h-[40px] rounded-full border border-[#efe3dc] bg-[#faf5f2] text-[#4a5163] text-[13.5px] font-medium hover:text-[#f9593b] transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex-1 h-[40px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[14px] font-semibold shadow-md active:scale-[0.99] transition-transform cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface SettingsCenterPageProps {
  account: AccountSummary | null;
  onBack: () => void;
  onOpenChangePassword: () => void;
  onAccountUpdated: (updated: AccountSummary) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

export const SettingsCenterPage: React.FC<SettingsCenterPageProps> = ({
  account,
  onBack,
  onOpenChangePassword,
  onAccountUpdated,
  setGlobalLoading,
  showToast,
}) => {
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [showNicknameModal, setShowNicknameModal] = useState(false);
  const [nicknameInput, setNicknameInput] = useState(account?.memberName || '');

  const handleCopyUid = async () => {
    const uid = account?.uid || '';
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
    } catch {
      // ignore clipboard fallback
    }
    showToast('Copied');
  };

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nicknameInput.trim();
    if (trimmed.length < 3 || trimmed.length > 24) {
      showToast('Nickname must be 3 to 24 characters');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.updateProfile({ memberName: trimmed });
      onAccountUpdated(res.account);
      setShowNicknameModal(false);
      showToast('Nickname updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update nickname');
    } finally {
      setGlobalLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header: < | Settings Center */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Settings Center</h1>
        </header>

        {/* Top Profile Card (Avatar, Nickname, UID) */}
        <div className="px-3 pt-3">
          <div className="rounded-[12px] bg-gradient-to-b from-[#fff4ef] via-[#faf5f2] to-[#faf5f2] px-4 py-4 shadow-lg border border-white/5">
            {/* Row 1: Avatar + Change avatar > */}
            <button
              type="button"
              onClick={() => setShowAvatarModal(true)}
              className="w-full flex items-center justify-between pb-3.5 focus:outline-none active:opacity-90 transition-opacity cursor-pointer"
            >
              <UserAvatarCircle avatarId={account?.avatarId} size={58} />
              <div className="flex items-center gap-1.5 text-[#f9593b] text-[12.5px]">
                <span>Change avatar</span>
                <ChevronRight className="w-4 h-4 text-[#6d7485]" />
              </div>
            </button>

            {/* Row 2: Nickname */}
            <button
              type="button"
              onClick={() => {
                setNicknameInput(account?.memberName || '');
                setShowNicknameModal(true);
              }}
              className="w-full py-3.5 flex items-center justify-between border-t border-[#efe3dc] focus:outline-none active:opacity-90 transition-opacity cursor-pointer"
            >
              <span className="text-[#4a5163] text-[13.5px]">Nickname</span>
              <div className="flex items-center gap-1.5 text-[#1f2433] text-[13.5px] font-medium">
                <span>{account?.memberName || 'MEMBER'}</span>
                <ChevronRight className="w-4 h-4 text-[#6d7485]" />
              </div>
            </button>

            {/* Row 3: UID */}
            <div className="pt-3.5 pb-1 flex items-center justify-between border-t border-[#efe3dc]">
              <span className="text-[#4a5163] text-[13.5px]">UID</span>
              <button
                type="button"
                onClick={handleCopyUid}
                className="flex items-center gap-2 text-[#1f2433] text-[13.5px] font-medium active:scale-95 transition-transform focus:outline-none cursor-pointer"
              >
                <span>{account?.uid || '00000000'}</span>
                <Copy className="w-3.5 h-3.5 text-[#f9593b]" />
              </button>
            </div>
          </div>

          {/* Section Heading: | Security information */}
          <div className="mt-5 mb-2.5 flex items-center gap-2 px-0.5">
            <span className="w-[3px] h-[16px] rounded-full bg-[#f9593b] block" />
            <h2 className="text-white text-[15px] font-semibold tracking-tight">
              Security information
            </h2>
          </div>

          {/* Login Password Row */}
          <button
            type="button"
            onClick={onOpenChangePassword}
            className="w-full rounded-[10px] bg-[#ffffff] px-4 h-[56px] flex items-center justify-between shadow-md active:scale-[0.99] transition-transform focus:outline-none cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="w-[34px] h-[34px] rounded-[9px] bg-[#fff4ef] flex items-center justify-center shrink-0">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="4" y="10" width="16" height="11" rx="3" fill="#f9593b" />
                  <path
                    d="M8 10V7a4 4 0 0 1 8 0v3"
                    stroke="#ff9472"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                  <circle cx="12" cy="15.5" r="1.5" fill="#ffffff" />
                </svg>
              </div>
              <span className="text-[#1f2433] text-[14px] font-normal">Login password</span>
            </div>

            <div className="flex items-center gap-1 text-[#4a5163] text-[13px]">
              <span>Edit</span>
              <ChevronRight className="w-4 h-4 text-[#6d7485]" />
            </div>
          </button>
        </div>

        {/* Reusable Avatar Picker Modal with Save Button */}
        <AvatarPickerModal
          open={showAvatarModal}
          currentAvatarId={account?.avatarId}
          onClose={() => setShowAvatarModal(false)}
          onSaved={onAccountUpdated}
          setGlobalLoading={setGlobalLoading}
          showToast={showToast}
        />

        {/* Edit Nickname Modal */}
        {showNicknameModal && (
          <div
            onClick={() => setShowNicknameModal(false)}
            className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center px-5"
          >
            <form
              onSubmit={handleSaveNickname}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[350px] rounded-[14px] bg-[#ffffff] p-5 border border-[#efe3dc] shadow-2xl"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#efe3dc]">
                <h3 className="text-[#1f2433] text-[15.5px] font-semibold">Change Nickname</h3>
                <button
                  type="button"
                  onClick={() => setShowNicknameModal(false)}
                  className="text-[#6d7485] hover:text-[#f9593b] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="mt-4">
                <label className="block text-[#4a5163] text-[12.5px] mb-2">Nickname</label>
                <input
                  type="text"
                  value={nicknameInput}
                  onChange={(e) => setNicknameInput(e.target.value)}
                  maxLength={24}
                  placeholder="Enter new nickname"
                  className="w-full h-[42px] rounded-[8px] bg-[#faf5f2] border border-[#efe3dc] px-3.5 text-[14px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:border-[#f9593b]"
                />
              </div>

              <button
                type="submit"
                className="mt-4 w-full h-[40px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[14.5px] font-semibold shadow-md active:scale-[0.99] transition-transform cursor-pointer"
              >
                Confirm
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
