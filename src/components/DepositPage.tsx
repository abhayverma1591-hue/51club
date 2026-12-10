import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, Copy, X } from 'lucide-react';
import { DEPOSIT_CHANNELS } from '../shared/financeTypes';
import type { AccountSummary, DepositChannelId, DepositRecord } from '../shared/financeTypes';
import { api } from '../services/api';
import {
  BonusRibbonBadge,
  DepositChannelIcon,
  DepositStatusBadge,
  EmptyScrollIllustration,
  SectionBookIcon,
  SectionDocIcon,
  SectionWalletIcon,
  WalletBalanceCard,
} from './SharedIcons';

interface DepositPageProps {
  account: AccountSummary | null;
  initialAmount?: number | null;
  onBack: () => void;
  onOpenHistory: () => void;
  onRefreshAccount: () => Promise<void>;
  onAccountUpdated?: (account: AccountSummary) => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}


const DEPOSIT_PRESETS = [
  { label: '100', value: 100 },
  { label: '300', value: 300 },
  { label: '500', value: 500 },
  { label: '700', value: 700 },
  { label: '1K', value: 1000 },
  { label: '2K', value: 2000 },
  { label: '3K', value: 3000 },
  { label: '5K', value: 5000 },
];

export const DepositPage: React.FC<DepositPageProps> = ({
  account,
  initialAmount,
  onBack,
  onOpenHistory,
  onRefreshAccount,
  onAccountUpdated,
  setGlobalLoading,
  showToast,
}) => {
  const [selectedChannel, setSelectedChannel] = useState<DepositChannelId>('UPI-QR');
  const [amountInput, setAmountInput] = useState<string>(
    initialAmount && Number.isFinite(initialAmount) && initialAmount >= 100
      ? String(initialAmount)
      : ''
  );
  const [recentDeposits, setRecentDeposits] = useState<DepositRecord[]>([]);
  const [loadedHistory, setLoadedHistory] = useState(false);
  const [verifyModalItem, setVerifyModalItem] = useState<DepositRecord | null>(null);
  const [utrInput, setUtrInput] = useState('');
  const verifyingRef = useRef(false);

  const fetchDepositsQuietly = async (): Promise<DepositRecord[]> => {
    try {
      const res = await api.listDeposits();
      const list = (res.deposits || []).slice(0, 5);
      setRecentDeposits(list);
      return list;
    } catch {
      return [];
    } finally {
      setLoadedHistory(true);
    }
  };

  const verifyDepositOrder = async (
    orderNumber: string,
    options: { silentIfPending?: boolean; utr?: string } = {}
  ) => {
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    setGlobalLoading(true);
    try {
      const res = await api.verifyDeposit(orderNumber, options.utr);
      if (res.account && onAccountUpdated) {
        onAccountUpdated(res.account);
      }
      await fetchDepositsQuietly();

      if (res.status === 'Completed') {
        showToast('Deposit completed! Wallet balance updated.');
        return;
      }

      if (res.status === 'Failed') {
        if (!options.silentIfPending) {
          showToast(res.message || 'Deposit payment was not completed.');
        }
        return;
      }

      if (!options.silentIfPending) {
        showToast(res.message || 'Deposit order is pending.');
      }
    } catch (err) {
      if (!options.silentIfPending) {
        showToast(err instanceof Error ? err.message : 'Unable to check deposit right now');
      }
    } finally {
      verifyingRef.current = false;
      setGlobalLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const init = async () => {
      setGlobalLoading(true);
      try {
        await fetchDepositsQuietly();
      } finally {
        if (active) setGlobalLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parsedAmount = Number(amountInput);
  const isValidAmount = Number.isFinite(parsedAmount) && parsedAmount >= 100 && parsedAmount <= 50000;

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidAmount) {
      showToast('Deposit amount must be ₹100.00 - ₹50,000.00');
      return;
    }

    setGlobalLoading(true);
    try {
      const res = await api.createDeposit({
        amount: parsedAmount,
        channel: selectedChannel,
      });
      setAmountInput('');
      await fetchDepositsQuietly();
      showToast(res.message || 'Deposit order created.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create deposit order');
    } finally {
      setGlobalLoading(false);
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    showToast('Copy successfully');
  };

  const openHistoryVerifyModal = (item: DepositRecord) => {
    setVerifyModalItem(item);
    setUtrInput(item.utr || '');
  };

  const handleSubmitHistoryUtrVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyModalItem) return;
    const cleanUtr = utrInput.trim().replace(/\s+/g, '');
    if (!/^[A-Za-z0-9]{8,32}$/.test(cleanUtr)) {
      showToast('Please enter a valid UTR / Reference Number (8-32 letters or digits)');
      return;
    }
    const orderNumber = verifyModalItem.orderNumber;
    setVerifyModalItem(null);
    setUtrInput('');
    await verifyDepositOrder(orderNumber, { utr: cleanUtr });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header: < | Deposit | Deposit history */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>

          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Deposit</h1>

          <button
            type="button"
            onClick={onOpenHistory}
            className="absolute right-3.5 text-[#4a5163] text-[12.5px] font-normal hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            Deposit history
          </button>
        </header>

        <div className="px-3 pt-3 flex flex-col gap-3">
          {/* Blue Balance Card */}
          <WalletBalanceCard
            label="Balance"
            balance={account?.balance ?? 0}
            onRefresh={onRefreshAccount}
          />

          {/* 4 Payment Channel Tiles (UPI-QR, UPI x QR, E-Wallet, Paytm x QR) */}
          <div className="grid grid-cols-4 gap-2">
            {DEPOSIT_CHANNELS.map((ch) => {
              const active = selectedChannel === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedChannel(ch.id)}
                  className={`relative h-[86px] rounded-[9px] px-1.5 pt-3 pb-2 flex flex-col items-center justify-between transition-all active:scale-[0.97] focus:outline-none overflow-hidden ${
                    active
                      ? 'bg-gradient-to-b from-[#ff7e52] to-[#f2492d] shadow-lg'
                      : 'bg-[#ffffff] hover:bg-[#fff4ef]'
                  }`}
                >
                  <BonusRibbonBadge text={ch.bonusText} />
                  <div className="mt-1 flex items-center justify-center min-h-[32px]">
                    <DepositChannelIcon channel={ch.id} />
                  </div>
                  <span
                    className={`text-[11px] font-medium leading-tight text-center truncate w-full ${
                      active ? 'text-[#1f2433]' : 'text-[#4a5163]'
                    }`}
                  >
                    {ch.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Deposit Amount Card */}
          <form onSubmit={handleDepositSubmit} className="rounded-[10px] bg-[#ffffff] p-3.5 shadow-md">
            <div className="flex items-center gap-2 mb-3">
              <SectionWalletIcon />
              <h2 className="text-[#1f2433] text-[14.5px] font-semibold tracking-tight">
                Deposit amount
              </h2>
            </div>

            {/* Preset Amount Grid (3 cols) */}
            <div className="grid grid-cols-3 gap-2">
              {DEPOSIT_PRESETS.map((preset) => {
                const isSelected = Number(amountInput) === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setAmountInput(String(preset.value))}
                    className={`h-[34px] rounded-[6px] px-2.5 flex items-center justify-between text-[13px] font-medium transition-all active:scale-[0.98] focus:outline-none ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white border border-transparent shadow-sm'
                        : 'bg-[#faf5f2] border border-[#efe3dc] text-[#f9593b]'
                    }`}
                  >
                    <span className={isSelected ? 'text-white/90' : 'text-[#6d7485]'}>₹</span>
                    <span className="flex-1 text-center font-semibold">{preset.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Amount Input Field */}
            <div className="mt-3.5 h-[44px] rounded-full bg-[#faf5f2] px-4 flex items-center gap-2.5 border border-[#efe3dc]">
              <span className="text-[#f9593b] text-[16px] font-bold">₹</span>
              <span className="h-4 w-[1px] bg-[#fff4ef]" />
              <input
                type="number"
                inputMode="decimal"
                min={100}
                max={50000}
                step="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="₹100.00 - ₹50,000.00"
                className="flex-1 bg-transparent text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none"
              />
              {amountInput && (
                <button
                  type="button"
                  onClick={() => setAmountInput('')}
                  aria-label="Clear amount"
                  className="w-5 h-5 rounded-full border border-[#eadcd4] text-[#6d7485] flex items-center justify-center hover:text-[#f9593b] focus:outline-none"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Deposit Button */}
            <button
              type="submit"
              disabled={!isValidAmount}
              className={`mt-3.5 w-full h-[42px] rounded-full text-[15px] font-semibold tracking-wide transition-all focus:outline-none ${
                isValidAmount
                  ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-md active:scale-[0.99]'
                  : 'bg-[#fff4ef] text-[#6d7485] cursor-not-allowed'
              }`}
            >
              Deposit
            </button>
          </form>

          {/* Recharge Instructions Card */}
          <div className="rounded-[10px] bg-[#ffffff] p-3.5 shadow-md">
            <div className="flex items-center gap-2 mb-3">
              <SectionBookIcon />
              <h2 className="text-[#1f2433] text-[14.5px] font-semibold tracking-tight">
                Recharge instructions
              </h2>
            </div>

            <div className="rounded-[8px] border border-[#efe3dc] bg-[#ffffff] p-3 flex flex-col gap-2.5 text-[11.5px] text-[#6d7485] leading-[1.45]">
              {[
                'If the transfer time is up, please fill out the deposit form again.',
                'The transfer amount must match the order you created, otherwise the money cannot be credited successfully.',
                'If you transfer the wrong amount, our company will not be responsible for the lost amount!',
                'Note: do not cancel the deposit order after the money has been transferred.',
              ].map((line, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="w-1.5 h-1.5 rotate-45 bg-[#f9593b] mt-1.5 shrink-0 block" />
                  <p>{line}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom Deposit History Section right on Deposit page */}
          <div className="pt-1">
            <div className="flex items-center gap-2 mb-2.5 px-0.5">
              <SectionDocIcon />
              <h2 className="text-[#1f2433] text-[14.5px] font-semibold tracking-tight">
                Deposit history
              </h2>
            </div>

            {recentDeposits.length > 0 ? (
              <div className="flex flex-col gap-2.5">
                {recentDeposits.map((item) => (
                  <div
                    key={item.orderNumber}
                    className="rounded-[10px] bg-[#ffffff] p-3.5 shadow-md"
                  >
                    <div className="flex items-center justify-between pb-2.5 border-b border-[#efe3dc]">
                      <span className="px-3.5 py-1 rounded-[6px] bg-[#18b660] text-white text-[12.5px] font-semibold leading-tight">
                        Deposit
                      </span>
                      <DepositStatusBadge status={item.status} />
                    </div>

                    <div className="pt-2.5 flex flex-col gap-2 text-[12.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[#6d7485]">Order amount</span>
                        <span className="text-[#f59f2a] font-bold text-[13.5px]">
                          ₹{item.amount.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6d7485]">Type</span>
                        <span className="text-[#4a5163]">{item.channelDisplay}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#6d7485]">Time</span>
                        <span className="text-[#4a5163]">{item.createdAt}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#6d7485] shrink-0">Order number</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.orderNumber)}
                          className="inline-flex items-center gap-1.5 text-[#4a5163] hover:text-[#f9593b] focus:outline-none truncate"
                        >
                          <span className="truncate">{item.orderNumber}</span>
                          <Copy className="w-3.5 h-3.5 text-[#6d7485] shrink-0" />
                        </button>
                      </div>
                      {item.utr && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#6d7485] shrink-0">UTR</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(item.utr!)}
                            className="inline-flex items-center gap-1.5 text-[#4a5163] hover:text-[#f9593b] focus:outline-none truncate"
                          >
                            <span className="truncate">{item.utr}</span>
                            <Copy className="w-3.5 h-3.5 text-[#6d7485] shrink-0" />
                          </button>
                        </div>
                      )}
                      {item.status === 'Pending' && (
                        <div className="pt-1.5 flex justify-end">
                          <button
                            type="button"
                            onClick={() => openHistoryVerifyModal(item)}
                            className="h-[30px] px-4 rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[12px] font-semibold active:scale-95 transition-transform focus:outline-none"
                          >
                            Verify
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="mt-1 w-full h-[38px] rounded-full border border-[#f9593b]/75 text-[#f9593b] text-[13.5px] font-medium active:scale-[0.99] transition-transform focus:outline-none"
                >
                  All history
                </button>
              </div>
            ) : (
              loadedHistory && <EmptyScrollIllustration label="Nothing here" />
            )}
          </div>
        </div>

        {/* UTR Verification Modal for Deposit History cards */}
        {verifyModalItem && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 px-5">
            <div className="w-full max-w-[360px] rounded-[14px] bg-[#ffffff] border border-[#efe3dc] p-4 shadow-2xl">
              <div className="flex items-center justify-between pb-2.5 border-b border-[#efe3dc]">
                <h2 className="text-[#1f2433] text-[15px] font-semibold">Submit UTR Reference</h2>
                <button
                  type="button"
                  onClick={() => {
                    setVerifyModalItem(null);
                    setUtrInput('');
                  }}
                  aria-label="Close"
                  className="p-1 text-[#6d7485] hover:text-[#f9593b] focus:outline-none"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="mt-3 rounded-[9px] bg-[#faf5f2] border border-[#efe3dc] p-3 flex flex-col gap-1.5 text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6d7485]">Order number</span>
                  <span className="text-[#1f2433] font-medium truncate">
                    {verifyModalItem.orderNumber}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#6d7485]">Order amount</span>
                  <span className="text-[#f59f2a] font-bold">
                    ₹{verifyModalItem.amount.toFixed(2)}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmitHistoryUtrVerify} className="mt-3.5 flex flex-col gap-3">
                <div>
                  <label className="block text-[12px] text-[#f9593b] font-medium mb-1.5">
                    Enter UTR / Reference Number
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={32}
                    value={utrInput}
                    onChange={(e) => setUtrInput(e.target.value.replace(/[^A-Za-z0-9]/g, ''))}
                    placeholder="Enter 12-digit UTR number"
                    autoFocus
                    className="w-full h-[42px] rounded-[8px] bg-[#faf5f2] border border-[#efe3dc] px-3.5 text-[13.5px] text-[#1f2433] placeholder-[#9da3b0] focus:outline-none focus:border-[#f9593b]"
                  />
                  <p className="mt-1.5 text-[11px] text-[#6d7485] leading-[1.4]">
                    Save your UTR or reference number against this deposit order.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setVerifyModalItem(null);
                      setUtrInput('');
                    }}
                    className="h-[38px] rounded-full border border-[#efe3dc] text-[#f9593b] text-[13px] font-medium active:scale-[0.98] transition-transform focus:outline-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-[38px] rounded-full bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white text-[13px] font-semibold shadow-md active:scale-[0.98] transition-transform focus:outline-none"
                  >
                    Verify
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
