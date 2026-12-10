import type {
  AccountSummary,
  AppLanguage,
  DepositChannelId,
  DepositRecord,
  FeedbackRecord,
  GameBetRecord,
  GameStatisticsResponse,
  GameStatsRange,
  GiftCouponRecord,
  NotificationRecord,
  TransactionRecord,
  VipHistoryRecord,
  WithdrawMethod,
  WithdrawalRecord,
} from '../shared/financeTypes';

// Session token held strictly in JS memory (never localStorage/sessionStorage);
// persistent login across refreshes relies on the server-set HttpOnly; Secure; SameSite=None; Partitioned cookie.
let inMemorySessionToken: string | null = null;

// Clean up any legacy browser-stored session token or phone key
try {
  localStorage.removeItem('slgame_session_token');
  localStorage.removeItem('slwin_active_phone');
} catch {
  // ignore storage errors
}

export function getStoredSessionToken(): string | null {
  return inMemorySessionToken;
}

export function setStoredSessionToken(token: string | null): void {
  inMemorySessionToken = token;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredSessionToken();
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'SLGame-Client');
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
    cache: options.cache ?? 'no-store',
  });

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new ApiError(
      response.ok
        ? 'API proxy is not configured on this host. Please check deployment setup.'
        : `Server unavailable (HTTP ${response.status}). Please try again.`,
      response.ok ? 502 : response.status
    );
  }

  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new ApiError(data.error || 'Request failed', response.status);
  }
  return data;
}

export const api = {
  login(phone: string, password: string, countryCode?: string) {
    return apiRequest<{ token: string; account: AccountSummary }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ phone, password, ...(countryCode ? { countryCode } : {}) }),
    });
  },

  register(payload: {
    phone: string;
    countryCode: string;
    password: string;
    inviteCode: string;
    wheelInviteCode?: string;
  }) {
    return apiRequest<{ token: string; account: AccountSummary }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    setStoredSessionToken(null);
    return apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }).catch(() => ({
      ok: true,
    }));
  },

  getAccountSummary() {
    return apiRequest<{ account: AccountSummary }>('/api/account/summary');
  },

  updateProfile(payload: { memberName?: string; avatarId?: string; language?: AppLanguage }) {
    return apiRequest<{ message: string; account: AccountSummary }>('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  changePassword(payload: {
    oldPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    return apiRequest<{ message: string }>('/api/account/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  submitFeedback(message: string) {
    return apiRequest<{ message: string; feedback: FeedbackRecord }>('/api/feedback', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  listTodayNotifications() {
    return apiRequest<{ notifications: NotificationRecord[]; todayDate: string }>(
      '/api/notifications'
    );
  },

  listBets(params?: { tab?: string; game?: string; date?: string }) {
    const qs = new URLSearchParams();
    if (params?.tab) qs.set('tab', params.tab);
    if (params?.game && params.game !== 'All') qs.set('game', params.game);
    if (params?.date) qs.set('date', params.date);
    const queryStr = qs.toString();
    return apiRequest<{ bets: GameBetRecord[] }>(`/api/bets${queryStr ? `?${queryStr}` : ''}`);
  },

  getGameStatistics(range: GameStatsRange) {
    return apiRequest<GameStatisticsResponse>(
      `/api/game-statistics?range=${encodeURIComponent(range)}`
    );
  },

  listGiftCoupons() {
    return apiRequest<{ coupons: GiftCouponRecord[] }>('/api/gift-coupons');
  },

  getGiftRedeemHistory() {
    return apiRequest<{
      history: Array<{
        id: string;
        code: string;
        status: string;
        date: string;
        amount: string;
        rawAmount: number;
      }>;
      dailyClaimsUsed?: number;
      dailyClaimsLimit?: number;
    }>('/api/gift/history');
  },

  redeemGiftCode(code: string) {
    return apiRequest<{
      ok: boolean;
      code: string;
      amount: number;
      message: string;
      dailyClaimsUsed?: number;
      dailyClaimsLimit?: number;
      claim: {
        id: string;
        code: string;
        status: string;
        date: string;
        amount: string;
        rawAmount: number;
      };
      account: AccountSummary;
    }>('/api/gift/redeem', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },

  bindBankCard(payload: {
    holderName: string;
    mobile: string;
    bankName: string;
    ifsc: string;
    accountNumber: string;
  }) {
    return apiRequest<{ message: string; account: AccountSummary }>('/api/payment-methods/bank', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  bindUpi(payload: { holderName: string; upiId: string; mobile: string }) {
    return apiRequest<{ message: string; account: AccountSummary }>('/api/payment-methods/upi', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  createDeposit(payload: { amount: number; channel: DepositChannelId }) {
    return apiRequest<{
      deposit: DepositRecord;
      message: string;
    }>('/api/deposits', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  verifyDeposit(orderNumber: string, utr?: string) {
    return apiRequest<{
      status: DepositRecord['status'];
      deposit: DepositRecord;
      account: AccountSummary | null;
      message: string;
    }>(`/api/deposits/${encodeURIComponent(orderNumber)}/verify`, {
      method: 'POST',
      body: JSON.stringify(utr ? { utr } : {}),
    });
  },

  listDeposits(params?: { channel?: string; status?: string; date?: string }) {
    const qs = new URLSearchParams();
    if (params?.channel && params.channel !== 'All') qs.set('channel', params.channel);
    if (params?.status && params.status !== 'All') qs.set('status', params.status);
    if (params?.date) qs.set('date', params.date);
    const queryStr = qs.toString();
    return apiRequest<{ deposits: DepositRecord[] }>(
      `/api/deposits${queryStr ? `?${queryStr}` : ''}`
    );
  },

  createWithdrawal(payload: { amount: number; method: WithdrawMethod; phone?: string }) {
    return apiRequest<{
      message: string;
      account: AccountSummary;
      withdrawal: WithdrawalRecord;
    }>('/api/withdrawals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listWithdrawals(params?: { method?: string; status?: string; date?: string }) {
    const qs = new URLSearchParams();
    if (params?.method && params.method !== 'All') qs.set('method', params.method);
    if (params?.status && params.status !== 'All') qs.set('status', params.status);
    if (params?.date) qs.set('date', params.date);
    const queryStr = qs.toString();
    return apiRequest<{ withdrawals: WithdrawalRecord[] }>(
      `/api/withdrawals${queryStr ? `?${queryStr}` : ''}`
    );
  },

  listTransactions(params?: { type?: string; date?: string }) {
    const qs = new URLSearchParams();
    if (params?.type && params.type !== 'All') qs.set('type', params.type);
    if (params?.date) qs.set('date', params.date);
    const queryStr = qs.toString();
    return apiRequest<{ transactions: TransactionRecord[] }>(
      `/api/transactions${queryStr ? `?${queryStr}` : ''}`
    );
  },

  listVipHistory() {
    return apiRequest<{ history: VipHistoryRecord[] }>('/api/vip/history');
  },

  claimVipLevelReward(level: number) {
    return apiRequest<{ message: string; account: AccountSummary }>('/api/vip/claim-level', {
      method: 'POST',
      body: JSON.stringify({ level }),
    });
  },

  claimVipMonthlyReward() {
    return apiRequest<{ message: string; account: AccountSummary }>('/api/vip/claim-monthly', {
      method: 'POST',
    });
  },

  async uploadSupportFile(file: File, kind: 'photo' | 'pdf' | 'video') {
    const token = getStoredSessionToken();
    const headers = new Headers();
    headers.set('X-Requested-With', 'SLGame-Client');
    headers.set('Content-Type', file.type || 'application/octet-stream');
    headers.set('X-File-Name', encodeURIComponent(file.name));
    headers.set('X-File-Kind', kind);
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch('/api/support/upload', {
      method: 'POST',
      headers,
      body: file,
      credentials: 'include',
    });

    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
      url?: string;
      fileName?: string;
      size?: number;
      kind?: string;
    };
    if (!response.ok || !data.url) {
      throw new Error(data.error || 'File upload failed');
    }
    return {
      url: data.url,
      fileName: data.fileName || file.name,
      size: data.size || file.size,
      kind,
    };
  },

  createWorkOrder(payload: {
    category: import('../shared/financeTypes').WorkOrderCategory;
    categoryLabel: string;
    uid?: string;
    phone?: string;
    orderNumber?: string;
    amount?: number;
    utr?: string;
    orderTime?: string;
    dateStr?: string;
    dayStr?: string;
    formEntries: string[];
    attachmentUrls: string[];
  }) {
    return apiRequest<{
      message: string;
      workOrder: import('../shared/financeTypes').WorkOrderRecord;
    }>('/api/support/work-orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listWorkOrders(lookupId?: string) {
    const qs = lookupId ? `?id=${encodeURIComponent(lookupId)}` : '';
    return apiRequest<{
      workOrders: import('../shared/financeTypes').WorkOrderRecord[];
    }>(`/api/support/work-orders${qs}`);
  },

  startSupportChat(uid: string) {
    return apiRequest<{
      chat: import('../shared/financeTypes').SupportChatSession;
      messages: import('../shared/financeTypes').SupportChatMessage[];
    }>('/api/support/chats/start', {
      method: 'POST',
      body: JSON.stringify({ uid }),
    });
  },

  getSupportChatMessages(uid: string) {
    return apiRequest<{
      chat: import('../shared/financeTypes').SupportChatSession | null;
      messages: import('../shared/financeTypes').SupportChatMessage[];
    }>(`/api/support/chats/${encodeURIComponent(uid)}/messages`);
  },

  sendSupportChatMessage(
    uid: string,
    payload: { text?: string; attachmentUrl?: string; attachmentName?: string }
  ) {
    return apiRequest<{
      message: import('../shared/financeTypes').SupportChatMessage;
    }>(`/api/support/chats/${encodeURIComponent(uid)}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getPromotionSummary() {
    return apiRequest<import('../shared/financeTypes').PromotionSummaryResponse>(
      '/api/promotion/summary'
    );
  },

  claimInvitationBonus(tier: number) {
    return apiRequest<{
      message: string;
      bonusAmount: number;
      account: AccountSummary;
      claimedTiers: number[];
    }>('/api/promotion/claim-invitation-bonus', {
      method: 'POST',
      body: JSON.stringify({ tier }),
    });
  },

  getAttendanceSummary() {
    return apiRequest<import('../shared/financeTypes').AttendanceSummaryResponse>(
      '/api/activity/attendance'
    );
  },

  checkInAttendance() {
    return apiRequest<{
      message: string;
      day: number;
      bonusAmount: number;
      account: AccountSummary;
      attendance: import('../shared/financeTypes').AttendanceSummaryResponse;
    }>('/api/activity/attendance/check-in', {
      method: 'POST',
    });
  },

  getActivityBonusSummary() {
    return apiRequest<import('../shared/financeTypes').ActivityBonusSummaryResponse>(
      '/api/activity/bonus-summary'
    );
  },

  getWheelState() {
    return apiRequest<import('../shared/financeTypes').InviteWheelStateResponse>(
      '/api/wheel/state'
    );
  },

  openWheelGiftBox(boxIndex: number) {
    return apiRequest<{
      chosenAmount: number;
      boxAmounts: number[];
      selectedBoxIndex: number;
      state: import('../shared/financeTypes').InviteWheelStateResponse;
    }>('/api/wheel/open-box', {
      method: 'POST',
      body: JSON.stringify({ boxIndex }),
    });
  },

  spinInviteWheel() {
    return apiRequest<{
      rewardAmount: number;
      newTotal: number;
      targetSegmentIndex: number;
      state: import('../shared/financeTypes').InviteWheelStateResponse;
    }>('/api/wheel/spin', {
      method: 'POST',
    });
  },

  requestWheelCashout() {
    return apiRequest<{
      message: string;
      orderId: string;
      state: import('../shared/financeTypes').InviteWheelStateResponse;
    }>('/api/wheel/cashout', {
      method: 'POST',
    });
  },

  getDepositWheelState() {
    return apiRequest<import('../shared/financeTypes').DepositWheelStateResponse>(
      '/api/deposit-wheel/state',
      { cache: 'no-store' }
    );
  },

  spinDepositWheel() {
    return apiRequest<{
      rewardAmount: 5 | 20;
      targetSegmentIndex: number;
      account: import('../shared/financeTypes').AccountSummary;
      state: import('../shared/financeTypes').DepositWheelStateResponse;
    }>('/api/deposit-wheel/spin', {
      method: 'POST',
    });
  },

  getWinGoLiveStatus(mode: import('../shared/financeTypes').WinGoInterval) {
    return apiRequest<import('../shared/financeTypes').WinGoLiveStatusResponse>(
      `/api/live-status?mode=${encodeURIComponent(mode)}`,
      { cache: 'no-store' }
    );
  },

  getWinGoState(interval: import('../shared/financeTypes').WinGoInterval, page = 1) {
    return apiRequest<import('../shared/financeTypes').WinGoStateResponse>(
      `/api/wingo/state?interval=${encodeURIComponent(interval)}&page=${encodeURIComponent(String(page))}`,
      { cache: 'no-store' }
    );
  },

  placeWinGoBet(payload: {
    interval: import('../shared/financeTypes').WinGoInterval;
    betType: import('../shared/financeTypes').WinGoBetType;
    selection: string;
    unitAmount: number;
    quantity: number;
    period: string;
  }) {
    return apiRequest<import('../shared/financeTypes').WinGoPlaceBetResponse>('/api/wingo/bet', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getWinGoMyBets(interval?: import('../shared/financeTypes').WinGoInterval) {
    const qs = interval ? `?interval=${encodeURIComponent(interval)}` : '';
    return apiRequest<{
      bets: import('../shared/financeTypes').WinGoBetRecord[];
      account: AccountSummary | null;
    }>(`/api/wingo/my-bets${qs}`);
  },

  getBettingRebateState() {
    return apiRequest<import('../shared/financeTypes').BettingRebateStateResponse>(
      '/api/rebate/state'
    );
  },

  claimBettingRebate(category: import('../shared/financeTypes').RebateCategoryTab) {
    return apiRequest<import('../shared/financeTypes').BettingRebateClaimResponse>(
      '/api/rebate/claim',
      {
        method: 'POST',
        body: JSON.stringify({ category }),
      }
    );
  },

  getFirstDepositBonusState() {
    return apiRequest<import('../shared/financeTypes').FirstDepositBonusStateResponse>(
      '/api/first-deposit-bonus/state'
    );
  },

  claimFirstDepositBonus(tierAmount: number) {
    return apiRequest<import('../shared/financeTypes').FirstDepositBonusClaimResponse>(
      '/api/first-deposit-bonus/claim',
      {
        method: 'POST',
        body: JSON.stringify({ tierAmount }),
      }
    );
  },

  getAviatorState(
    lite = false,
    channel: import('../shared/financeTypes').AviatorChannel = 'main'
  ) {
    const params = new URLSearchParams();
    if (lite) params.set('lite', '1');
    if (channel !== 'main') params.set('channel', channel);
    const qs = params.toString();
    return apiRequest<import('../shared/financeTypes').AviatorStateResponse>(
      `/api/aviator/state${qs ? `?${qs}` : ''}`,
      { cache: 'no-store' }
    );
  },

  placeAviatorBet(payload: {
    channel?: import('../shared/financeTypes').AviatorChannel;
    panel: 1 | 2;
    amount: number;
    autoCashout?: number | null;
  }) {
    return apiRequest<import('../shared/financeTypes').AviatorBetResponse>('/api/aviator/bet', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  cancelAviatorBet(
    panel: 1 | 2,
    channel: import('../shared/financeTypes').AviatorChannel = 'main'
  ) {
    return apiRequest<{ message: string; account: AccountSummary }>('/api/aviator/cancel', {
      method: 'POST',
      body: JSON.stringify({ panel, channel }),
    });
  },

  cashoutAviatorBet(
    panel: 1 | 2,
    channel: import('../shared/financeTypes').AviatorChannel = 'main'
  ) {
    return apiRequest<import('../shared/financeTypes').AviatorCashoutResponse>(
      '/api/aviator/cashout',
      {
        method: 'POST',
        body: JSON.stringify({ panel, channel }),
      }
    );
  },

  getInOutGameUrl(gameMode: string, lang?: string, demo = false) {
    const params = new URLSearchParams({ gameMode });
    if (lang) params.set('lang', lang);
    if (demo) params.set('demo', '1');
    return apiRequest<import('../shared/financeTypes').InOutGameLaunchResponse>(
      `/api/inout/game-url?${params.toString()}`,
      { cache: 'no-store' }
    );
  },

  chatSupportAi(payload: {
    message: string;
    history: Array<{ role: 'user' | 'model'; text: string }>;
    image?: { mimeType: string; base64: string } | null;
    language?: 'hinglish' | 'en';
  }) {
    return apiRequest<{
      reply: string;
      showTelegramCard: boolean;
      accountUid: string | null;
    }>('/api/support/ai-chat', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
