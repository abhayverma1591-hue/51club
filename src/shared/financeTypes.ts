export type DepositChannelId =
  | 'UPI-QR'
  | 'UPI x QR'
  | 'E-Wallet'
  | 'Paytm x QR'
  | 'USDT-TRC20'
  | 'USDT-BEP20';

export type DepositStatus = 'Pending' | 'Success' | 'Completed' | 'Failed';

export type WithdrawMethod = 'BANK_CARD' | 'UPI';

export type WithdrawStatus = 'Pending' | 'Processing' | 'Completed' | 'Rejected';

export type TransactionType =
  | 'Deposit'
  | 'Withdraw'
  | 'Game moved in'
  | 'Game moved out'
  | 'One-Click rebate'
  | 'Deposit Gift'
  | 'VIP Level Reward'
  | 'VIP Monthly Reward'
  | 'Attendance Bonus'
  | 'Invitation Bonus'
  | 'Wheel Cash Out'
  | 'First Deposit Bonus'
  | 'Agent Salary';

export interface DepositChannelConfig {
  id: DepositChannelId;
  label: string;
  bonusText: string;
  minAmount: number;
  maxAmount: number;
  gatewayName: string;
}

export const DEPOSIT_CHANNELS: DepositChannelConfig[] = [
  {
    id: 'UPI-QR',
    label: 'UPI-QR',
    bonusText: '+3%',
    minAmount: 100,
    maxAmount: 50000,
    gatewayName: 'UPI QR',
  },
  {
    id: 'UPI x QR',
    label: 'UPI x QR',
    bonusText: '+3%',
    minAmount: 100,
    maxAmount: 50000,
    gatewayName: 'UPI x QR',
  },
  {
    id: 'E-Wallet',
    label: 'E-Wallet',
    bonusText: '+3%',
    minAmount: 100,
    maxAmount: 50000,
    gatewayName: 'E-Wallet',
  },
  {
    id: 'Paytm x QR',
    label: 'Paytm x QR',
    bonusText: '+3%',
    minAmount: 100,
    maxAmount: 50000,
    gatewayName: 'Paytm QR',
  },
];

export const WITHDRAW_LIMITS = {
  BANK_CARD: {
    min: 200,
    max: 50000,
    presets: [200, 300, 500, 1000, 2000, 5000, 10000, 50000],
  },
  UPI: {
    min: 300,
    max: 50000,
    presets: [300, 500, 1000, 2000, 5000, 10000, 20000, 50000],
  },
  DAILY_MAX_COUNT: 3,
  TIME_WINDOW_LABEL: '00:00-23:55',
} as const;

export interface VipLevelConfig {
  level: number;
  requiredExp: number;
  maintenanceExp: number;
  levelUpReward: number;
  monthlyReward: number; // 0 for VIP1 & VIP2 (no monthly reward card shown)
  safeRate: string;
  rebateRate: string;
  gradientClass: string;
  progressBarColor: string;
  badgePrimary: string;
  badgeSecondary: string;
  badgeAccent: string;
}

export const VIP_LEVELS: VipLevelConfig[] = [
  {
    level: 1,
    requiredExp: 3000,
    maintenanceExp: 1500,
    levelUpReward: 60,
    monthlyReward: 0,
    safeRate: '0.1%',
    rebateRate: '0.6%',
    gradientClass: 'from-[#9cb3ce] via-[#8ea5c0] to-[#748ca8]',
    progressBarColor: '#f5b942',
    badgePrimary: '#e4ecf5',
    badgeSecondary: '#9eb1c7',
    badgeAccent: '#ffffff',
  },
  {
    level: 2,
    requiredExp: 30000,
    maintenanceExp: 15000,
    levelUpReward: 180,
    monthlyReward: 0,
    safeRate: '0.1%',
    rebateRate: '0.6%',
    gradientClass: 'from-[#f8b96a] via-[#ef9f4f] to-[#e4893a]',
    progressBarColor: '#d96914',
    badgePrimary: '#ffe6a3',
    badgeSecondary: '#e88b26',
    badgeAccent: '#fff6d6',
  },
  {
    level: 3,
    requiredExp: 200000,
    maintenanceExp: 100000,
    levelUpReward: 690,
    monthlyReward: 290,
    safeRate: '0.15%',
    rebateRate: '0.6%',
    gradientClass: 'from-[#ff968a] via-[#f97876] to-[#f46468]',
    progressBarColor: '#e53848',
    badgePrimary: '#ffd6d6',
    badgeSecondary: '#eb5763',
    badgeAccent: '#fff0f0',
  },
  {
    level: 4,
    requiredExp: 3000000,
    maintenanceExp: 1500000,
    levelUpReward: 1890,
    monthlyReward: 890,
    safeRate: '0.15%',
    rebateRate: '0.65%',
    gradientClass: 'from-[#4bd2f6] via-[#2ab6ee] to-[#1aa2e5]',
    progressBarColor: '#0f73cc',
    badgePrimary: '#fff0a8',
    badgeSecondary: '#20a4f3',
    badgeAccent: '#d9f7ff',
  },
  {
    level: 5,
    requiredExp: 10000000,
    maintenanceExp: 5000000,
    levelUpReward: 6900,
    monthlyReward: 1890,
    safeRate: '0.2%',
    rebateRate: '0.65%',
    gradientClass: 'from-[#f37cd8] via-[#eb60c9] to-[#df4ab9]',
    progressBarColor: '#b82595',
    badgePrimary: '#ffec99',
    badgeSecondary: '#e649b7',
    badgeAccent: '#ffd9f5',
  },
  {
    level: 6,
    requiredExp: 50000000,
    maintenanceExp: 25000000,
    levelUpReward: 16900,
    monthlyReward: 6900,
    safeRate: '0.2%',
    rebateRate: '0.65%',
    gradientClass: 'from-[#1ed793] via-[#13be7f] to-[#0ca96f]',
    progressBarColor: '#0b8558',
    badgePrimary: '#ffec99',
    badgeSecondary: '#16c784',
    badgeAccent: '#d3fce9',
  },
  {
    level: 7,
    requiredExp: 300000000,
    maintenanceExp: 150000000,
    levelUpReward: 69000,
    monthlyReward: 16900,
    safeRate: '0.225%',
    rebateRate: '0.7%',
    gradientClass: 'from-[#38d96c] via-[#1ec255] to-[#10ad46]',
    progressBarColor: '#0d8234',
    badgePrimary: '#ffec99',
    badgeSecondary: '#22c55e',
    badgeAccent: '#dcfce7',
  },
  {
    level: 8,
    requiredExp: 1000000000,
    maintenanceExp: 500000000,
    levelUpReward: 169000,
    monthlyReward: 69000,
    safeRate: '0.25%',
    rebateRate: '0.7%',
    gradientClass: 'from-[#30a6ff] via-[#1f89f5] to-[#1572e8]',
    progressBarColor: '#0c52b5',
    badgePrimary: '#ffec99',
    badgeSecondary: '#2563eb',
    badgeAccent: '#dbeafe',
  },
  {
    level: 9,
    requiredExp: 5000000000,
    maintenanceExp: 2500000000,
    levelUpReward: 690000,
    monthlyReward: 169000,
    safeRate: '0.25%',
    rebateRate: '0.7%',
    gradientClass: 'from-[#b76dff] via-[#9e4ef7] to-[#8738eb]',
    progressBarColor: '#6721c2',
    badgePrimary: '#ffec99',
    badgeSecondary: '#9333ea',
    badgeAccent: '#f3e8ff',
  },
  {
    level: 10,
    requiredExp: 9999999999,
    maintenanceExp: 5000000000,
    levelUpReward: 1690000,
    monthlyReward: 690000,
    safeRate: '3%',
    rebateRate: '0.8%',
    gradientClass: 'from-[#f9b533] via-[#f5971c] to-[#ee7c0d]',
    progressBarColor: '#c75a00',
    badgePrimary: '#fff3b0',
    badgeSecondary: '#f59e0b',
    badgeAccent: '#fef3c7',
  },
];

export interface VipRuleItem {
  title: string;
  body: string;
}

export const VIP_RULES: VipRuleItem[] = [
  {
    title: 'Upgrade standard',
    body: "The VIP member's experience points (valid bet amount) that meet the requirements of the corresponding rank will be promoted to the corresponding VIP level, the member's VIP data statistics period starts from 00:00:00 days VIP system launched. VIP level calculation is refreshed every 10 minutes! The corresponding experience level is calculated according to valid odds 1:1 !",
  },
  {
    title: 'Upgrade order',
    body: 'The VIP level that meets the corresponding requirements can be promoted by one level every day, but the VIP level cannot be promoted by leapfrogging.',
  },
  {
    title: 'Level maintenance',
    body: 'VIP members need to complete the maintenance requirements of the corresponding level within 30 days after the "VIP level change"; if the promotion is completed during this period, the maintenance requirements will be calculated according to the current level.',
  },
  {
    title: 'Downgrade standard',
    body: 'If a VIP member fails to complete the corresponding level maintenance requirements within 30 days, the system will automatically deduct the experience points corresponding to the level. If the experience points are insufficient, the level will be downgraded, and the corresponding benefits will be adjusted to the downgraded level accordingly.',
  },
  {
    title: 'Upgrade Bonus',
    body: 'The upgrade benefits can be claimed on the VIP page after the member reaches the VIP membership level, and each VIP member can only get the upgrade reward of each level once.',
  },
  {
    title: 'Monthly reward',
    body: 'VIP members can earn the highest level of VIP rewards once a month. Can only be received once a month. Prizes cannot be accumulated. And any unclaimed rewards will be refreshed on the next settlement day. When receiving the highest level of monthly rewards this month Monthly Rewards earned in this month will be deducted e.g. when VIP1 earns 500 and upgrades to VIP2 to receive monthly rewards 500 will be deducted.',
  },
  {
    title: 'Real-time rebate',
    body: 'The higher the VIP level, the higher the return rate, all the games are calculated in real time and can be self-rewarded!',
  },
  {
    title: 'Safe',
    body: "VIP members who have reached the corresponding level will get additional benefits on safe deposit based on the member's VIP level.",
  },
];

export interface BankCardBinding {
  holderName: string;
  mobile: string;
  bankName: string;
  ifsc: string;
  maskedAccountNumber: string;
  accountHash: string;
  boundAt: string;
}

export interface UpiBinding {
  holderName: string;
  upiId: string;
  mobile: string;
  upiHash: string;
  boundAt: string;
}

export interface DepositRecord {
  orderNumber: string;
  amount: number;
  channel: DepositChannelId;
  channelDisplay: string;
  status: DepositStatus;
  utr?: string;
  createdAt: string;
}

export interface WithdrawalRecord {
  orderNumber: string;
  amount: number;
  method: WithdrawMethod;
  methodDisplay: string;
  status: WithdrawStatus;
  utr: string;
  remarks: string;
  destinationMasked: string;
  createdAt: string;
}

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  detail: string;
  amount: number;
  direction: 'credit' | 'debit';
  remark: string;
  createdAt: string;
}

export interface VipHistoryRecord {
  id: string;
  title: string;
  expChange: number;
  rewardAmount: number;
  createdAt: string;
}

export type AppLanguage = 'en' | 'hi';

export type GameStatsCategoryKey = 'lottery' | 'video' | 'Slot' | 'Fish' | 'sport' | 'ChessCard';

export type GameStatsRange = 'today' | 'yesterday' | 'week' | 'month';

export type BetHistoryTabKey =
  | 'Lottery'
  | 'Casino'
  | 'Fishing'
  | 'Rummy'
  | 'Original'
  | 'Slots'
  | 'Sports';

export const BET_HISTORY_TABS: { id: BetHistoryTabKey; label: string; games: string[] }[] = [
  { id: 'Lottery', label: 'Lottery', games: ['Win Go', 'K3', '5D', 'Trx Win Go'] },
  { id: 'Casino', label: 'Casino', games: ['All', 'Live Baccarat', 'Roulette', 'Dragon Tiger'] },
  { id: 'Fishing', label: 'Fishing', games: ['All', 'Mega Fishing', 'Jackpot Fishing'] },
  { id: 'Rummy', label: 'Rummy', games: ['All', 'Classic Rummy', 'Teen Patti'] },
  { id: 'Original', label: 'Original', games: ['All', 'Aviator', 'Chicken Road', 'Plinko', 'Limbo'] },
  { id: 'Slots', label: 'Slots', games: ['All', 'JILI Slots', 'PG Slots'] },
  { id: 'Sports', label: 'Sports', games: ['All', 'Cricket', 'Football'] },
];

export const GAME_STATS_CATEGORIES: { key: GameStatsCategoryKey; label: string }[] = [
  { key: 'lottery', label: 'lottery' },
  { key: 'video', label: 'video' },
  { key: 'Slot', label: 'Slot' },
  { key: 'Fish', label: 'Fish' },
  { key: 'sport', label: 'sport' },
  { key: 'ChessCard', label: 'ChessCard' },
];

export interface AvatarOption {
  id: string;
  label: string;
  imageUrl: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  {
    id: 'avatar_1',
    label: 'Profile 1',
    imageUrl: 'https://i.ibb.co/Q7QhMVQ4/8-ea087ede.webp',
    bgFrom: '#3b82f6',
    bgTo: '#1d4ed8',
    accent: '#bfdbfe',
  },
  {
    id: 'avatar_2',
    label: 'Profile 2',
    imageUrl: 'https://i.ibb.co/LdcZZG2B/8-ea087ede.png',
    bgFrom: '#f59e0b',
    bgTo: '#d97706',
    accent: '#fef3c7',
  },
  {
    id: 'avatar_3',
    label: 'Profile 3',
    imageUrl: 'https://i.ibb.co/7JXnc6c4/6-7c7f5203.webp',
    bgFrom: '#10b981',
    bgTo: '#047857',
    accent: '#d1fae5',
  },
  {
    id: 'avatar_4',
    label: 'Profile 4',
    imageUrl: 'https://i.ibb.co/pj3xCyVg/6-7c7f5203.png',
    bgFrom: '#f43f5e',
    bgTo: '#be123c',
    accent: '#ffe4e6',
  },
];

export interface FeedbackRecord {
  id: string;
  phone: string;
  uid: string;
  memberName: string;
  message: string;
  status: 'unread' | 'reviewed';
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  dateKey: string;
  read: boolean;
  createdAt: string;
}

export interface GameBetRecord {
  id: string;
  category: GameStatsCategoryKey;
  betTab: BetHistoryTabKey;
  gameName: string;
  period: string;
  betAmount: number;
  payoutAmount: number;
  netProfit: number;
  status: 'Win' | 'Loss' | 'Pending';
  dateKey: string;
  createdAt: string;
}

export interface GameCategoryStats {
  category: GameStatsCategoryKey;
  totalBet: number;
  betCount: number;
  winningAmount: number;
}

export interface GameStatisticsResponse {
  range: GameStatsRange;
  totalBet: number;
  categories: GameCategoryStats[];
}

export interface GiftCouponRecord {
  id: string;
  code: string;
  title: string;
  amount: number;
  status: 'Redeemed' | 'Active' | 'Expired';
  createdAt: string;
}

export interface AccountSummary {
  phone: string;
  countryCode: string;
  uid: string;
  memberName: string;
  avatarId: string;
  language: AppLanguage;
  agencyInviteCode: string;
  balance: number;
  requiredBet: number;
  withdrawableBalance: number;
  vipLevel: number;
  vipExp: number;
  daysUntilPayout: number;
  claimedLevelRewards: number[];
  claimedMonthlyRewardMonth: string;
  dailyRemainingWithdrawals: number;
  bankCard: BankCardBinding | null;
  upiAccount: UpiBinding | null;
  lastLogin: string;
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toFixed(2)}`;
}

export function formatNumberWithCommas(num: number): string {
  return num.toLocaleString('en-US');
}

export function getDaysUntilFirstOfNextMonth(now: Date = new Date()): number {
  const nextMonthFirst = new Date(now.getFullYear(), now.getMonth() + 1, 1, 2, 0, 0);
  const diffMs = nextMonthFirst.getTime() - now.getTime();
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

export type WorkOrderCategory =
  | 'deposit_not_received'
  | 'withdrawal_problem'
  | 'ifsc_modification'
  | 'change_login_password'
  | 'change_bank_name'
  | 'modify_bank_info'
  | 'modify_upi';

export type WorkOrderStatus = 'Pending Review' | 'Processing' | 'Resolved' | 'Rejected';

export interface WorkOrderAttachment {
  label: string;
  fileName: string;
  url: string;
}

export interface WorkOrderRecord {
  id: string;
  phone: string;
  uid: string;
  category: WorkOrderCategory;
  categoryLabel: string;
  status: WorkOrderStatus;
  orderNumber: string;
  amount: number;
  utr: string;
  orderTime: string;
  dateStr: string;
  dayStr: string;
  formEntries: string[];
  attachmentUrls: string[];
  adminRemark: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportChatSession {
  chatId: string;
  uid: string;
  phone: string;
  memberName: string;
  status: 'open' | 'waiting_admin' | 'resolved';
  lastMessage: string;
  unreadAdminCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SupportChatMessage {
  id: string;
  chatId: string;
  uid: string;
  sender: 'user' | 'admin' | 'system';
  text: string;
  attachmentUrl: string;
  attachmentName: string;
  createdAt: string;
}

export type IndianBankSector =
  | 'Public Sector'
  | 'Private Sector'
  | 'Gramin Banks'
  | 'Payments Banks'
  | 'Small Finance'
  | 'Co-operative';

export interface IndianBankEntry {
  name: string;
  sector: IndianBankSector;
  aliases?: string[];
}

export const INDIAN_BANK_CATALOG: IndianBankEntry[] = [
  // 1. Public Sector Banks (All 12 Scheduled PSBs)
  { name: 'State Bank of India', sector: 'Public Sector', aliases: ['SBI'] },
  { name: 'Bank of Baroda', sector: 'Public Sector', aliases: ['BOB'] },
  { name: 'Punjab National Bank', sector: 'Public Sector', aliases: ['PNB'] },
  { name: 'Canara Bank', sector: 'Public Sector', aliases: ['CNRB', 'Syndicate'] },
  { name: 'Union Bank of India', sector: 'Public Sector', aliases: ['UBI', 'UBIN', 'Andhra Bank', 'Corporation Bank'] },
  { name: 'Bank of India', sector: 'Public Sector', aliases: ['BOI', 'BKID'] },
  { name: 'Indian Bank', sector: 'Public Sector', aliases: ['IDIB', 'Allahabad Bank'] },
  { name: 'Central Bank of India', sector: 'Public Sector', aliases: ['CBI', 'CBIN'] },
  { name: 'Indian Overseas Bank', sector: 'Public Sector', aliases: ['IOB', 'IOBA'] },
  { name: 'UCO Bank', sector: 'Public Sector', aliases: ['UCBA'] },
  { name: 'Bank of Maharashtra', sector: 'Public Sector', aliases: ['BOM', 'MAHB'] },
  { name: 'Punjab & Sind Bank', sector: 'Public Sector', aliases: ['PSB', 'PSIB'] },

  // 2. Private Sector Banks (All Scheduled Private & Major Foreign Retail Banks)
  { name: 'HDFC Bank', sector: 'Private Sector', aliases: ['HDFC'] },
  { name: 'ICICI Bank', sector: 'Private Sector', aliases: ['ICIC'] },
  { name: 'Axis Bank', sector: 'Private Sector', aliases: ['UTIB'] },
  { name: 'Kotak Mahindra Bank', sector: 'Private Sector', aliases: ['KKBK', 'Kotak'] },
  { name: 'IndusInd Bank', sector: 'Private Sector', aliases: ['INDB'] },
  { name: 'Yes Bank', sector: 'Private Sector', aliases: ['YESB'] },
  { name: 'IDBI Bank', sector: 'Private Sector', aliases: ['IBKL'] },
  { name: 'IDFC FIRST Bank', sector: 'Private Sector', aliases: ['IDFB', 'IDFC'] },
  { name: 'Federal Bank', sector: 'Private Sector', aliases: ['FDRL'] },
  { name: 'Bandhan Bank', sector: 'Private Sector', aliases: ['BDBL'] },
  { name: 'RBL Bank', sector: 'Private Sector', aliases: ['RATN', 'Ratnakar'] },
  { name: 'South Indian Bank', sector: 'Private Sector', aliases: ['SIBL', 'SIB'] },
  { name: 'Karur Vysya Bank', sector: 'Private Sector', aliases: ['KVBL', 'KVB'] },
  { name: 'City Union Bank', sector: 'Private Sector', aliases: ['CIUB', 'CUB'] },
  { name: 'Karnataka Bank', sector: 'Private Sector', aliases: ['KARB', 'KBL'] },
  { name: 'Tamilnad Mercantile Bank', sector: 'Private Sector', aliases: ['TMBL', 'TMB'] },
  { name: 'Jammu & Kashmir Bank', sector: 'Private Sector', aliases: ['JAKA', 'JK Bank', 'J&K Bank'] },
  { name: 'CSB Bank', sector: 'Private Sector', aliases: ['CSBK', 'Catholic Syrian'] },
  { name: 'DCB Bank', sector: 'Private Sector', aliases: ['DCBL'] },
  { name: 'Dhanlaxmi Bank', sector: 'Private Sector', aliases: ['DLXB'] },
  { name: 'Nainital Bank', sector: 'Private Sector', aliases: ['NTBL'] },
  { name: 'DBS Bank India', sector: 'Private Sector', aliases: ['DBSS', 'Lakshmi Vilas', 'Digibank'] },
  { name: 'SBM Bank India', sector: 'Private Sector', aliases: ['STCB'] },
  { name: 'Standard Chartered Bank India', sector: 'Private Sector', aliases: ['SCBL'] },
  { name: 'HSBC Bank India', sector: 'Private Sector', aliases: ['HSBC'] },
  { name: 'Citibank India', sector: 'Private Sector', aliases: ['CITI'] },

  // 3. Payments Banks (All Indian Payments Banks)
  { name: 'Airtel Payments Bank', sector: 'Payments Banks', aliases: ['AIRP', 'Airtel'] },
  { name: 'India Post Payments Bank', sector: 'Payments Banks', aliases: ['IPPB', 'IPOS', 'Post Office'] },
  { name: 'Paytm Payments Bank', sector: 'Payments Banks', aliases: ['PYTM', 'Paytm'] },
  { name: 'Fino Payments Bank', sector: 'Payments Banks', aliases: ['FINO'] },
  { name: 'Jio Payments Bank', sector: 'Payments Banks', aliases: ['JIOP', 'Jio'] },
  { name: 'NSDL Payments Bank', sector: 'Payments Banks', aliases: ['NSPB', 'NSDL'] },

  // 4. Small Finance Banks (All Scheduled SFBs)
  { name: 'AU Small Finance Bank', sector: 'Small Finance', aliases: ['AUBL', 'AU Bank'] },
  { name: 'Equitas Small Finance Bank', sector: 'Small Finance', aliases: ['ESFB', 'Equitas'] },
  { name: 'Ujjivan Small Finance Bank', sector: 'Small Finance', aliases: ['UJVN', 'Ujjivan'] },
  { name: 'Jana Small Finance Bank', sector: 'Small Finance', aliases: ['JSFB', 'Jana'] },
  { name: 'ESAF Small Finance Bank', sector: 'Small Finance', aliases: ['ESMF', 'ESAF'] },
  { name: 'Suryoday Small Finance Bank', sector: 'Small Finance', aliases: ['SURY', 'Suryoday'] },
  { name: 'Utkarsh Small Finance Bank', sector: 'Small Finance', aliases: ['UTKS', 'Utkarsh'] },
  { name: 'Capital Small Finance Bank', sector: 'Small Finance', aliases: ['CLBL', 'Capital SFB'] },
  { name: 'Unity Small Finance Bank', sector: 'Small Finance', aliases: ['UNBA', 'Unity SFB'] },
  { name: 'Shivalik Small Finance Bank', sector: 'Small Finance', aliases: ['SMCB', 'Shivalik'] },
  { name: 'North East Small Finance Bank', sector: 'Small Finance', aliases: ['NESF', 'NESFB'] },
  { name: 'Slice Small Finance Bank', sector: 'Small Finance', aliases: ['Slice'] },

  // 5. Regional Rural Banks / Gramin Banks (All States of India)
  { name: 'Andhra Pradesh Grameena Vikas Bank', sector: 'Gramin Banks', aliases: ['APGVB', 'Gramin', 'RRB'] },
  { name: 'Andhra Pragathi Grameena Bank', sector: 'Gramin Banks', aliases: ['APGB', 'Gramin', 'RRB'] },
  { name: 'Arunachal Pradesh Rural Bank', sector: 'Gramin Banks', aliases: ['APRB', 'Gramin', 'RRB'] },
  { name: 'Aryavart Bank', sector: 'Gramin Banks', aliases: ['ARYA', 'UP Gramin', 'Gramin', 'RRB'] },
  { name: 'Assam Gramin Vikash Bank', sector: 'Gramin Banks', aliases: ['AGVB', 'Gramin', 'RRB'] },
  { name: 'Bangiya Gramin Vikash Bank', sector: 'Gramin Banks', aliases: ['BGVB', 'Gramin', 'RRB'] },
  { name: 'Baroda Gujarat Gramin Bank', sector: 'Gramin Banks', aliases: ['BGGB', 'BOB Gramin', 'Gramin', 'RRB'] },
  { name: 'Baroda Rajasthan Kshetriya Gramin Bank', sector: 'Gramin Banks', aliases: ['BRKGB', 'BOB Gramin', 'Gramin', 'RRB'] },
  { name: 'Baroda UP Bank', sector: 'Gramin Banks', aliases: ['BUPB', 'Baroda Uttar Pradesh Gramin Bank', 'BOB Gramin', 'Gramin', 'RRB'] },
  { name: 'Chaitanya Godavari Grameena Bank', sector: 'Gramin Banks', aliases: ['CGGB', 'Gramin', 'RRB'] },
  { name: 'Chhattisgarh Rajya Gramin Bank', sector: 'Gramin Banks', aliases: ['CRGB', 'CG Gramin', 'Gramin', 'RRB'] },
  { name: 'Dakshin Bihar Gramin Bank', sector: 'Gramin Banks', aliases: ['DBGB', 'MBGB', 'Bihar Gramin', 'Gramin', 'RRB'] },
  { name: 'Ellaquai Dehati Bank', sector: 'Gramin Banks', aliases: ['EDB', 'JK Gramin', 'Gramin', 'RRB'] },
  { name: 'Himachal Pradesh Gramin Bank', sector: 'Gramin Banks', aliases: ['HPGB', 'Gramin', 'RRB'] },
  { name: 'J&K Grameen Bank', sector: 'Gramin Banks', aliases: ['JKGB', 'Jammu Kashmir Gramin', 'Gramin', 'RRB'] },
  { name: 'Jharkhand Rajya Gramin Bank', sector: 'Gramin Banks', aliases: ['JRGB', 'Gramin', 'RRB'] },
  { name: 'Karnataka Gramin Bank', sector: 'Gramin Banks', aliases: ['KGB', 'PKGB', 'Gramin', 'RRB'] },
  { name: 'Karnataka Vikas Grameena Bank', sector: 'Gramin Banks', aliases: ['KVGB', 'Gramin', 'RRB'] },
  { name: 'Kerala Gramin Bank', sector: 'Gramin Banks', aliases: ['KLGB', 'Gramin', 'RRB'] },
  { name: 'Madhya Pradesh Gramin Bank', sector: 'Gramin Banks', aliases: ['MPGB', 'Gramin', 'RRB'] },
  { name: 'Madhyanchal Gramin Bank', sector: 'Gramin Banks', aliases: ['MGB', 'MP Gramin', 'Gramin', 'RRB'] },
  { name: 'Maharashtra Gramin Bank', sector: 'Gramin Banks', aliases: ['MAHG', 'MGB', 'Gramin', 'RRB'] },
  { name: 'Manipur Rural Bank', sector: 'Gramin Banks', aliases: ['MRB', 'Gramin', 'RRB'] },
  { name: 'Meghalaya Rural Bank', sector: 'Gramin Banks', aliases: ['MGRB', 'Gramin', 'RRB'] },
  { name: 'Mizoram Rural Bank', sector: 'Gramin Banks', aliases: ['MZRB', 'Gramin', 'RRB'] },
  { name: 'Nagaland Rural Bank', sector: 'Gramin Banks', aliases: ['NRB', 'Gramin', 'RRB'] },
  { name: 'Odisha Gramya Bank', sector: 'Gramin Banks', aliases: ['OGB', 'Gramin', 'RRB'] },
  { name: 'Paschim Banga Gramin Bank', sector: 'Gramin Banks', aliases: ['PBGB', 'WB Gramin', 'Gramin', 'RRB'] },
  { name: 'Prathama UP Gramin Bank', sector: 'Gramin Banks', aliases: ['PUPGB', 'Sarva UP Gramin', 'Gramin', 'RRB'] },
  { name: 'Puduvai Bharathiar Grama Bank', sector: 'Gramin Banks', aliases: ['PBGB', 'Puducherry Gramin', 'Gramin', 'RRB'] },
  { name: 'Punjab Gramin Bank', sector: 'Gramin Banks', aliases: ['PGB', 'Gramin', 'RRB'] },
  { name: 'Rajasthan Marudhara Gramin Bank', sector: 'Gramin Banks', aliases: ['RMGB', 'Gramin', 'RRB'] },
  { name: 'Saptagiri Grameena Bank', sector: 'Gramin Banks', aliases: ['SGB', 'Gramin', 'RRB'] },
  { name: 'Sarva Haryana Gramin Bank', sector: 'Gramin Banks', aliases: ['SHGB', 'Haryana Gramin', 'Gramin', 'RRB'] },
  { name: 'Saurashtra Gramin Bank', sector: 'Gramin Banks', aliases: ['SGB', 'Gujarat Gramin', 'Gramin', 'RRB'] },
  { name: 'Tamil Nadu Grama Bank', sector: 'Gramin Banks', aliases: ['TNGB', 'Pandyan Grama', 'Gramin', 'RRB'] },
  { name: 'Telangana Grameena Bank', sector: 'Gramin Banks', aliases: ['TGB', 'Deccan Grameena', 'Gramin', 'RRB'] },
  { name: 'Tripura Gramin Bank', sector: 'Gramin Banks', aliases: ['TGB', 'Gramin', 'RRB'] },
  { name: 'Utkal Grameen Bank', sector: 'Gramin Banks', aliases: ['UGB', 'Odisha Gramin', 'Gramin', 'RRB'] },
  { name: 'Uttar Banga Kshetriya Gramin Bank', sector: 'Gramin Banks', aliases: ['UBKGB', 'Gramin', 'RRB'] },
  { name: 'Uttar Bihar Gramin Bank', sector: 'Gramin Banks', aliases: ['UBGB', 'Bihar Gramin', 'Gramin', 'RRB'] },
  { name: 'Uttarakhand Gramin Bank', sector: 'Gramin Banks', aliases: ['UKGB', 'Gramin', 'RRB'] },
  { name: 'Vidharbha Konkan Gramin Bank', sector: 'Gramin Banks', aliases: ['VKGB', 'Maharashtra Gramin', 'Gramin', 'RRB'] },

  // 6. Co-operative & State Apex Co-operative Banks
  { name: 'Saraswat Co-operative Bank', sector: 'Co-operative', aliases: ['SRCB', 'Saraswat'] },
  { name: 'Cosmos Co-operative Bank', sector: 'Co-operative', aliases: ['COSB', 'Cosmos'] },
  { name: 'Shamrao Vithal Co-operative Bank', sector: 'Co-operative', aliases: ['SVCB', 'SVC Bank'] },
  { name: 'Abhyudaya Co-operative Bank', sector: 'Co-operative', aliases: ['ABHY', 'Abhyudaya'] },
  { name: 'Bharat Co-operative Bank', sector: 'Co-operative', aliases: ['BCBM'] },
  { name: 'TJSB Sahakari Bank', sector: 'Co-operative', aliases: ['TJSB', 'Thane Janata'] },
  { name: 'NKGSB Co-operative Bank', sector: 'Co-operative', aliases: ['NKGS'] },
  { name: 'Kalupur Commercial Co-operative Bank', sector: 'Co-operative', aliases: ['KCCB'] },
  { name: 'Mehsana Urban Co-operative Bank', sector: 'Co-operative', aliases: ['MSNU'] },
  { name: 'AP Mahesh Co-operative Urban Bank', sector: 'Co-operative', aliases: ['APMC'] },
  { name: 'Janata Sahakari Bank Pune', sector: 'Co-operative', aliases: ['JSBP'] },
  { name: 'GS Mahanagar Co-operative Bank', sector: 'Co-operative', aliases: ['MCBL'] },
  { name: 'Rajkot Nagrik Sahakari Bank', sector: 'Co-operative', aliases: ['RNSB'] },
  { name: 'Surat Peoples Co-operative Bank', sector: 'Co-operative', aliases: ['SPCB'] },
  { name: 'Maharashtra State Co-operative Bank', sector: 'Co-operative', aliases: ['MSCI', 'MSC Bank'] },
  { name: 'Gujarat State Co-operative Bank', sector: 'Co-operative', aliases: ['GSCB'] },
  { name: 'Uttar Pradesh Co-operative Bank', sector: 'Co-operative', aliases: ['UPCB', 'UP Sahakari'] },
  { name: 'Bihar State Co-operative Bank', sector: 'Co-operative', aliases: ['BSCB'] },
  { name: 'Rajasthan State Co-operative Bank', sector: 'Co-operative', aliases: ['RSCB', 'Apex Bank'] },
  { name: 'Madhya Pradesh Rajya Sahakari Bank', sector: 'Co-operative', aliases: ['MPRSB', 'MP Apex Bank'] },
  { name: 'West Bengal State Co-operative Bank', sector: 'Co-operative', aliases: ['WBSC'] },
  { name: 'Tamil Nadu State Apex Co-operative Bank', sector: 'Co-operative', aliases: ['TNSC'] },
  { name: 'Kerala State Co-operative Bank', sector: 'Co-operative', aliases: ['KSCB', 'Kerala Bank'] },
  { name: 'Karnataka State Co-operative Apex Bank', sector: 'Co-operative', aliases: ['KSCAB', 'Apex Bank'] },
  { name: 'Andhra Pradesh State Co-operative Bank', sector: 'Co-operative', aliases: ['APCOB'] },
  { name: 'Telangana State Co-operative Apex Bank', sector: 'Co-operative', aliases: ['TSCAB'] },
  { name: 'Odisha State Co-operative Bank', sector: 'Co-operative', aliases: ['OSCB'] },
  { name: 'Haryana State Co-operative Apex Bank', sector: 'Co-operative', aliases: ['HARCO'] },
  { name: 'Punjab State Co-operative Bank', sector: 'Co-operative', aliases: ['PSCB'] },
  { name: 'Himachal Pradesh State Co-operative Bank', sector: 'Co-operative', aliases: ['HPSCB'] },
  { name: 'Uttarakhand State Co-operative Bank', sector: 'Co-operative', aliases: ['USCB'] },
  { name: 'Assam Co-operative Apex Bank', sector: 'Co-operative', aliases: ['ACAB'] },
  { name: 'Delhi State Co-operative Bank', sector: 'Co-operative', aliases: ['DSCB'] },
  { name: 'Goa State Co-operative Bank', sector: 'Co-operative', aliases: ['GSCB'] },
  { name: 'Jharkhand State Co-operative Bank', sector: 'Co-operative', aliases: ['JSCB'] },
  { name: 'Chhattisgarh Rajya Sahakari Bank', sector: 'Co-operative', aliases: ['CRSB', 'CG Apex Bank'] },
];

export const INDIAN_BANKS: string[] = INDIAN_BANK_CATALOG.map((b) => b.name);

export interface InvitationBonusTier {
  tier: number;
  title: string;
  requiredUsers: number;
  minFirstDeposit: number;
  bonus: number;
}

export const INVITATION_BONUS_TIERS: InvitationBonusTier[] = [
  {
    tier: 1,
    title: 'Bonus 1',
    requiredUsers: 1,
    minFirstDeposit: 300,
    bonus: 58,
  },
  {
    tier: 2,
    title: 'Bonus 2',
    requiredUsers: 3,
    minFirstDeposit: 500,
    bonus: 188,
  },
  {
    tier: 3,
    title: 'Bonus 3',
    requiredUsers: 10,
    minFirstDeposit: 600,
    bonus: 588,
  },
  {
    tier: 4,
    title: 'Bonus 4',
    requiredUsers: 30,
    minFirstDeposit: 700,
    bonus: 1588,
  },
  {
    tier: 5,
    title: 'Bonus 5',
    requiredUsers: 70,
    minFirstDeposit: 800,
    bonus: 3588,
  },
  {
    tier: 6,
    title: 'Bonus 6',
    requiredUsers: 100,
    minFirstDeposit: 1000,
    bonus: 5588,
  },
];

export interface SubordinateItem {
  subUid: string;
  subPhoneMasked: string;
  subMemberName: string;
  level: number;
  registeredDateKey: string;
  depositCount: number;
  depositAmount: number;
  firstDepositAmount: number;
  firstDepositDateKey: string;
  totalBet: number;
  commissionEarned: number;
  lastActivityDateKey: string;
  createdAt: string;
}

export interface PromotionStatsBucket {
  registerCount: number;
  depositCount: number;
  depositAmount: number;
  firstDepositCount: number;
  firstDepositAmount: number;
  bettorsCount: number;
  totalBet: number;
}

export interface PromotionSummaryResponse {
  agencyInviteCode: string;
  yesterdayCommission: number;
  thisWeekCommission: number;
  totalCommission: number;
  direct: PromotionStatsBucket;
  team: PromotionStatsBucket;
  invitationProgress: {
    registeredCount: number;
    depositQualifiedCount: number;
    fullyQualifiedCount: number;
    tierDepositCounts: Record<number, number>;
    claimedTiers: number[];
    totalInvitationBonusClaimed: number;
  };
  subordinates: SubordinateItem[];
}

export interface AttendanceTier {
  day: number;
  requiredDeposit: number;
  bonus: number;
}

export const ATTENDANCE_TIERS: AttendanceTier[] = [
  { day: 1, requiredDeposit: 200, bonus: 4 },
  { day: 2, requiredDeposit: 500, bonus: 20 },
  { day: 3, requiredDeposit: 3000, bonus: 65 },
  { day: 4, requiredDeposit: 8000, bonus: 180 },
  { day: 5, requiredDeposit: 20000, bonus: 450 },
  { day: 6, requiredDeposit: 80000, bonus: 2200 },
  { day: 7, requiredDeposit: 200000, bonus: 6000 },
];

export interface AttendanceHistoryRecord {
  id: string;
  day: number;
  amount: number;
  dateKey: string;
  createdAt: string;
}

export interface AttendanceSummaryResponse {
  streak: number;
  checkedInToday: boolean;
  accumulatedDeposit: number;
  totalAttendanceBonus: number;
  nextDay: number;
  history: AttendanceHistoryRecord[];
}

export interface ReceivedBonusRecord {
  id: string;
  type: string;
  detail: string;
  amount: number;
  dateKey: string;
  createdAt: string;
}

export interface ClaimableBonusItem {
  id: string;
  kind: 'invitation' | 'vip_level' | 'vip_monthly';
  type: string;
  title: string;
  amount: number;
  tier?: number;
  level?: number;
  dateKey: string;
}

export interface ActivityBonusSummaryResponse {
  todayBonus: number;
  totalBonus: number;
  receivedBonuses: ReceivedBonusRecord[];
  claimableBonuses: ClaimableBonusItem[];
}

export const INVITE_WHEEL_CONFIG = {
  TARGET_AMOUNT: 500,
  REQUIRED_FRIENDS: 7,
  FRIEND_MIN_DEPOSIT: 200,
  FRIEND_TURNOVER_MULTIPLIER: 3,
  FRIEND_MIN_BET: 600,
  CYCLE_DURATION_MS: 72 * 60 * 60 * 1000,
  INACTIVITY_RESET_MS: 24 * 60 * 60 * 1000,
  APPROVAL_PROCESSING_MS: 10 * 60 * 1000,
  CASHOUT_WITHDRAW_REQUIRED_BET: 1200,
} as const;

export type WheelRecordSource = 'gift_box' | 'free_spin' | 'invite_spin';
export type WheelCashoutStatus = 'Pending' | 'Processing' | 'Success' | 'Rejected';

export interface WheelRecordItem {
  id: string;
  cycleId: string;
  memberName: string;
  amount: number;
  source: WheelRecordSource;
  createdAt: string;
}

export interface WheelReferralItem {
  subUid: string;
  subMemberName: string;
  depositTotal: number;
  betTotal: number;
  qualified: boolean;
  spinAwarded: boolean;
  createdAt: string;
}

export interface WheelCashoutRecord {
  id: string;
  cycleId: string;
  amount: number;
  status: WheelCashoutStatus;
  rejectReason: string;
  approvedAtMs: number;
  completeAfterMs: number;
  credited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InviteWheelStateResponse {
  cycleId: string;
  wheelInviteCode: string;
  memberName: string;
  avatarId: string;
  boxOpened: boolean;
  selectedBoxIndex: number;
  boxAmounts: number[];
  currentAmount: number;
  remainingTo500: number;
  spinsAvailable: number;
  qualifiedInvites: number;
  requiredInvites: number;
  cycleStartedAtMs: number;
  cycleExpiresAtMs: number;
  inactivityResetAtMs: number;
  serverNowMs: number;
  canCashOut: boolean;
  records: WheelRecordItem[];
  referrals: WheelReferralItem[];
  cashouts: WheelCashoutRecord[];
}

export const DEPOSIT_WHEEL_BANNER_URL = 'https://iili.io/onwzcrb.md.png';

export const DEPOSIT_WHEEL_TIERS = [
  { depositAmount: 500, spins: 1 },
  { depositAmount: 1000, spins: 1 },
  { depositAmount: 2000, spins: 1 },
  { depositAmount: 5000, spins: 2 },
  { depositAmount: 10000, spins: 3 },
  { depositAmount: 50000, spins: 4 },
  { depositAmount: 100000, spins: 5 },
] as const;

export interface DepositWheelRecordItem {
  id: string;
  spinTime: string;
  rewardType: string;
  prizeAmount: number;
  dateKey: string;
}

export interface DepositWheelStateResponse {
  todayDateKey: string;
  todayRechargeAmount: number;
  spinsAvailable: number;
  spinsTotalToday: number;
  spinsUsedToday: number;
  serverNowMs: number;
  history: DepositWheelRecordItem[];
}

// =========================================================================
// WINGO 24/7 SERVER-AUTHORITATIVE RNS GAME TYPES & CONSTANTS
// =========================================================================
export type WinGoInterval = '30s' | '1m' | '3m' | '5m';

export interface WinGoIntervalConfig {
  id: WinGoInterval;
  label: string;
  shortLabel: string;
  durationSec: number;
  typeCode: string;
}

export const WINGO_INTERVALS: WinGoIntervalConfig[] = [
  { id: '30s', label: 'WinGo 30sec', shortLabel: '30sec', durationSec: 30, typeCode: '5' },
  { id: '1m', label: 'WinGo 1 Min', shortLabel: '1Min', durationSec: 60, typeCode: '1' },
  { id: '3m', label: 'WinGo 3 Min', shortLabel: '3Min', durationSec: 180, typeCode: '2' },
  { id: '5m', label: 'WinGo 5 Min', shortLabel: '5Min', durationSec: 300, typeCode: '3' },
];

export const WINGO_CLOCK_ICON_URL = '/assets/aistudio/time-Dqn5mr54_5d4e96a3.png';

export const WINGO_BALL_IMAGES: Record<number, string> = {
  0: 'https://i.ibb.co/5Wgts4YH/ball-0-053d2b99.png',
  1: 'https://i.ibb.co/fzBcMb4q/ball-1-49176bf8.webp',
  2: 'https://i.ibb.co/gLb40ddZ/ball-2-7d433738.png',
  3: 'https://i.ibb.co/HfXKPBfR/ball-3-31762cc1.webp',
  4: 'https://i.ibb.co/CKbrt8gK/ball-4-ba9fa4ff.webp',
  5: 'https://i.ibb.co/tM87rKRY/ball-5-46891538.webp',
  6: 'https://i.ibb.co/NnZWTGQH/ball-6-44a39882.png',
  7: 'https://i.ibb.co/Rp9BPLqM/ball-7-c8babe29.png',
  8: 'https://i.ibb.co/4njR8npC/ball-8-9d781b7c.png',
  9: 'https://i.ibb.co/YT8yGXvv/ball-9-19985870.png',
};

export const WINGO_PAYOUT_MULTIPLIERS = {
  NUMBER: 8.8,
  BIG_SMALL: 1.92,
  COLOR: 1.92,
  COLOR_VIOLET_SPLIT: 1.5,
  VIOLET: 3.8,
  TAX_RATE: 0.02,
  LOCK_SECONDS: 5,
} as const;

export type WinGoBetType = 'color' | 'number' | 'size';
export type WinGoBetStatus = 'Pending' | 'Success' | 'Lose';
export type WinGoColorName = 'Green' | 'Red' | 'Violet';
export type WinGoSizeName = 'Big' | 'Small';

export interface WinGoRoundResult {
  period: string;
  interval: WinGoInterval;
  number: number;
  colors: WinGoColorName[];
  size: WinGoSizeName;
  settledAtMs: number;
}

export interface WinGoChartStats {
  missing: number[];
  avgMissing: number[];
  frequency: number[];
  maxConsecutive: number[];
}

export interface WinGoBetRecord {
  orderNumber: string;
  interval: WinGoInterval;
  intervalLabel: string;
  period: string;
  betType: WinGoBetType;
  selection: string;
  unitAmount: number;
  quantity: number;
  purchaseAmount: number;
  tax: number;
  amountAfterTax: number;
  status: WinGoBetStatus;
  resultNumber: number | null;
  resultColors: WinGoColorName[];
  resultSize: WinGoSizeName | null;
  payoutAmount: number;
  netProfit: number;
  orderTime: string;
  createdAtMs: number;
}

export type WinGoLiveColorLabel = 'Green' | 'Red' | 'Red-Violet' | 'Green-Violet';

export interface WinGoLiveDraw {
  issueNumber: string;
  period: string;
  interval: WinGoInterval;
  number: number;
  size: WinGoSizeName;
  bigSmall: WinGoSizeName;
  color: WinGoLiveColorLabel;
  colors: WinGoColorName[];
  rawColor: string;
  premium: string;
  settledAtMs: number;
}

export interface WinGoLiveStatusResponse {
  mode: WinGoInterval;
  gameCode: 'WinGo_30S' | 'WinGo_1M' | 'WinGo_3M' | 'WinGo_5M';
  durationSeconds: number;
  activePeriod: string;
  activeStartTime: number;
  activeEndTime: number;
  serverNowMs: number;
  secondsRemaining: number;
  current: WinGoLiveDraw | null;
  history: WinGoLiveDraw[];
  chartStats: WinGoChartStats;
  myBets: WinGoBetRecord[];
  newlySettledBets: WinGoBetRecord[];
  account: AccountSummary | null;
}

export interface WinGoStateResponse {
  interval: WinGoInterval;
  intervalLabel: string;
  durationSec: number;
  currentPeriod: string;
  periodStartMs: number;
  periodEndMs: number;
  serverNowMs: number;
  remainingMs: number;
  isBettingLocked: boolean;
  recentFive: WinGoRoundResult[];
  historyPage: number;
  totalHistoryPages: number;
  history: WinGoRoundResult[];
  chartStats: WinGoChartStats;
  myBets: WinGoBetRecord[];
  newlySettledBets: WinGoBetRecord[];
  account: AccountSummary | null;
}

export interface WinGoPlaceBetResponse {
  message: string;
  bet: WinGoBetRecord;
  account: AccountSummary;
}

// =========================================================================
// REAL-TIME BETTING REBATE TYPES & CONSTANTS (0.05% RATE, MIN RS 0.10)
// =========================================================================
export const BETTING_REBATE_CONFIG = {
  RATE_PERCENT: 0.05,
  RATE_DECIMAL: 0.0005,
  MIN_REBATE_AMOUNT: 0.1,
  MIN_BET_FOR_CLAIM: 200,
} as const;

export type RebateGameCategory = 'Lottery' | 'Casino' | 'Rummy' | 'Slots';
export type RebateCategoryTab = 'All' | RebateGameCategory;

export interface RebateHistoryRecord {
  id: string;
  category: RebateGameCategory;
  bettingRebate: number;
  rebateRate: number;
  rebateAmount: number;
  status: 'Completed';
  createdAtStr: string;
  createdAtMs: number;
}

export interface BettingRebateStateResponse {
  rebateRatePercent: number;
  minRebateAmount: number;
  pendingByCategory: Record<RebateGameCategory, number>;
  totalPendingBet: number;
  claimableByCategory: Record<RebateGameCategory, number>;
  totalClaimableRebate: number;
  todayRebate: number;
  totalRebate: number;
  history: RebateHistoryRecord[];
  account: AccountSummary | null;
}

export interface BettingRebateClaimResponse {
  message: string;
  claimedAmount: number;
  washedBetAmount: number;
  records: RebateHistoryRecord[];
  state: BettingRebateStateResponse;
  account: AccountSummary;
}

// =========================================================================
// EXTRA FIRST DEPOSIT BONUS (EXACT SINGLE-DEPOSIT MATCH, STRICTLY ONE-TIME)
// =========================================================================
export interface FirstDepositBonusTier {
  depositAmount: number;
  bonusAmount: number;
}

export const FIRST_DEPOSIT_BONUS_TIERS: FirstDepositBonusTier[] = [
  { depositAmount: 100000, bonusAmount: 800 },
  { depositAmount: 50000, bonusAmount: 500 },
  { depositAmount: 10000, bonusAmount: 200 },
  { depositAmount: 5000, bonusAmount: 100 },
  { depositAmount: 200, bonusAmount: 10 },
];

export const FIRST_DEPOSIT_BONUS_TURNOVER_MULTIPLIER = 3;

export type FirstDepositTierStatus = 'available' | 'claimable' | 'claimed' | 'ended';

export interface FirstDepositBonusTierState {
  depositAmount: number;
  bonusAmount: number;
  progress: number;
  status: FirstDepositTierStatus;
}

export interface FirstDepositBonusStateResponse {
  claimed: boolean;
  claimedTier: number;
  claimedAmount: number;
  claimedDate: string;
  tiers: FirstDepositBonusTierState[];
  account: AccountSummary | null;
}

export interface FirstDepositBonusClaimResponse {
  message: string;
  tierAmount: number;
  bonusAmount: number;
  turnoverAdded: number;
  state: FirstDepositBonusStateResponse;
  account: AccountSummary;
}

// =========================================================================
// AVIATOR SERVER-AUTHORITATIVE PROVABLY FAIR CRASH GAME TYPES & CONSTANTS
// =========================================================================
export const AVIATOR_CONFIG = {
  MIN_BET: 10,
  MAX_BET: 100000,
  MIN_AUTO_CASHOUT: 1.01,
  MAX_AUTO_CASHOUT: 1000,
  MAX_MULTIPLIER: 1000,
  RTP: 0.97,
  HOUSE_EDGE: 0.03,
  WAITING_DURATION_MS: 5500,
  CRASHED_DURATION_MS: 3200,
  GROWTH_RATE: 0.065,
} as const;

export type AviatorChannel = 'main' | 'spribe';
export type AviatorPhase = 'waiting' | 'flying' | 'crashed';
export type AviatorBetStatus = 'Active' | 'CashedOut' | 'Lost' | 'Cancelled';

export interface AviatorPlayerSeedEntry {
  maskedUser: string;
  avatarIndex: number;
  seed: string;
}

export interface AviatorRoundHistoryItem {
  roundId: string;
  crashPoint: number;
  serverSeed: string;
  sha256Hash: string;
  clientSeed?: string;
  playerSeeds?: AviatorPlayerSeedEntry[];
  combinedHash?: string;
  hex13?: string;
  decimal?: number;
  nonce?: string;
  digest?: string;
  rtp?: number;
  maxMultiplier?: number;
  timeStr: string;
  crashedAtMs: number;
}

export interface AviatorActiveBet {
  id: string;
  panel: 1 | 2;
  roundId: string;
  amount: number;
  autoCashout: number | null;
  status: AviatorBetStatus;
  cashoutMultiplier: number | null;
  payoutAmount: number;
}

export interface AviatorLiveBetEntry {
  id: string;
  maskedUser: string;
  avatarIndex: number;
  betAmount: number;
  cashoutMultiplier: number | null;
  cashoutAmount: number | null;
  isCurrentUser?: boolean;
}

export interface AviatorMyBetRecord {
  id: string;
  roundId: string;
  panel: 1 | 2;
  betAmount: number;
  cashoutMultiplier: number;
  crashMultiplier: number;
  payoutAmount: number;
  status: AviatorBetStatus;
  serverSeed: string;
  sha256Hash: string;
  timeStr: string;
  dateStr: string;
  createdAtMs: number;
}

export interface AviatorTopWinRecord {
  id: string;
  maskedUser: string;
  avatarIndex: number;
  dateLabel: string;
  betAmount: number;
  winAmount: number;
  resultMultiplier: number;
  roundMaxMultiplier: number;
  timeframe: 'Day' | 'Month' | 'Year';
}

export interface AviatorPreviousRoundSummary {
  roundId: string;
  crashPoint: number;
  totalWinAmount: number;
  bets: AviatorLiveBetEntry[];
}

export interface AviatorStateResponse {
  channel?: AviatorChannel;
  roundId: string;
  phase: AviatorPhase;
  serverNowMs: number;
  waitingStartMs: number;
  waitingEndMs: number;
  flightStartMs: number;
  crashedAtMs: number;
  nextRoundStartMs: number;
  currentMultiplier: number;
  crashPoint: number | null;
  serverSeedHash?: string;
  clientSeed?: string;
  nonce?: string;
  history: AviatorRoundHistoryItem[];
  activeBets: {
    panel1: AviatorActiveBet | null;
    panel2: AviatorActiveBet | null;
  };
  myBets: AviatorMyBetRecord[];
  allBetsCount: number;
  allBetsTotalCount?: number;
  totalWinAmount?: number;
  allBets: AviatorLiveBetEntry[];
  previousRound?: AviatorPreviousRoundSummary | null;
  topWins: AviatorTopWinRecord[];
  account: AccountSummary | null;
}

export interface AviatorBetResponse {
  message: string;
  bet: AviatorActiveBet;
  account: AccountSummary;
}

export interface AviatorCashoutResponse {
  message: string;
  bet: AviatorActiveBet;
  multiplier: number;
  payoutAmount: number;
  account: AccountSummary;
}


// =========================================================================
// AGENTS PORTFOLIO — TYPE 1 (DAILY AGENT SALARY) & TYPE 2 (1ST-3RD DEPOSIT BONUS)
// =========================================================================
export interface AgentType1SalaryTier {
  level: number;
  levelLabel: string;
  activeRangeLabel: string;
  minActiveMembers: number;
  maxActiveMembers: number | null;
  minDailyDeposit: number;
  dailySalary: number;
}

export const AGENT_TYPE1_SALARY_TIERS: AgentType1SalaryTier[] = [
  { level: 1, levelLabel: 'LV.1', activeRangeLabel: '5 - 10', minActiveMembers: 5, maxActiveMembers: 10, minDailyDeposit: 3000, dailySalary: 500 },
  { level: 2, levelLabel: 'LV.2', activeRangeLabel: '10 - 15', minActiveMembers: 10, maxActiveMembers: 15, minDailyDeposit: 5000, dailySalary: 800 },
  { level: 3, levelLabel: 'LV.3', activeRangeLabel: '15 - 20', minActiveMembers: 15, maxActiveMembers: 20, minDailyDeposit: 8000, dailySalary: 1200 },
  { level: 4, levelLabel: 'LV.4', activeRangeLabel: '21 - 30', minActiveMembers: 21, maxActiveMembers: 30, minDailyDeposit: 10000, dailySalary: 1800 },
  { level: 5, levelLabel: 'LV.5', activeRangeLabel: '31 - 40', minActiveMembers: 31, maxActiveMembers: 40, minDailyDeposit: 12000, dailySalary: 2500 },
  { level: 6, levelLabel: 'LV.6', activeRangeLabel: '41 - 50', minActiveMembers: 41, maxActiveMembers: 50, minDailyDeposit: 15000, dailySalary: 3500 },
  { level: 7, levelLabel: 'LV.7', activeRangeLabel: '51 - 60', minActiveMembers: 51, maxActiveMembers: 60, minDailyDeposit: 18000, dailySalary: 4500 },
  { level: 8, levelLabel: 'LV.8', activeRangeLabel: '61 - 70', minActiveMembers: 61, maxActiveMembers: 70, minDailyDeposit: 20000, dailySalary: 5500 },
  { level: 9, levelLabel: 'LV.9', activeRangeLabel: '71 - 80', minActiveMembers: 71, maxActiveMembers: 80, minDailyDeposit: 25000, dailySalary: 7000 },
  { level: 10, levelLabel: 'LV.10', activeRangeLabel: '81 - 100', minActiveMembers: 81, maxActiveMembers: 100, minDailyDeposit: 30000, dailySalary: 8500 },
  { level: 11, levelLabel: 'LV.11', activeRangeLabel: '101 - 150', minActiveMembers: 101, maxActiveMembers: 150, minDailyDeposit: 40000, dailySalary: 10000 },
  { level: 12, levelLabel: 'LV.12', activeRangeLabel: '151+', minActiveMembers: 151, maxActiveMembers: null, minDailyDeposit: 50000, dailySalary: 12000 },
];

export interface AgentType2DepositBracket {
  label: string;
  minAmount: number;
  maxAmount: number;
  bonus: number;
}

export const AGENT_TYPE2_DEPOSIT_TIERS: Record<1 | 2 | 3, AgentType2DepositBracket[]> = {
  1: [
    { label: '₹200 – ₹499', minAmount: 200, maxAmount: 499.99, bonus: 48 },
    { label: '₹500 – ₹999', minAmount: 500, maxAmount: 999.99, bonus: 98 },
    { label: '₹1,000 – ₹1,999', minAmount: 1000, maxAmount: 1999.99, bonus: 148 },
    { label: '₹2,000 – ₹4,999', minAmount: 2000, maxAmount: 4999.99, bonus: 198 },
    { label: '₹5,000 – ₹8,000', minAmount: 5000, maxAmount: 7999.99, bonus: 248 },
    { label: '₹8,000 – ₹14,999', minAmount: 8000, maxAmount: 14999.99, bonus: 448 },
    { label: '₹15,000 – ₹19,999', minAmount: 15000, maxAmount: 19999.99, bonus: 558 },
    { label: '₹20,000 – ₹1,00,000', minAmount: 20000, maxAmount: 100000, bonus: 1999 },
  ],
  2: [
    { label: '₹500 – ₹999', minAmount: 500, maxAmount: 999.99, bonus: 48 },
    { label: '₹1,000 – ₹1,999', minAmount: 1000, maxAmount: 1999.99, bonus: 98 },
    { label: '₹2,000 – ₹4,999', minAmount: 2000, maxAmount: 4999.99, bonus: 148 },
    { label: '₹5,000 – ₹8,000', minAmount: 5000, maxAmount: 7999.99, bonus: 198 },
    { label: '₹8,000 – ₹14,999', minAmount: 8000, maxAmount: 14999.99, bonus: 298 },
    { label: '₹15,000 – ₹19,999', minAmount: 15000, maxAmount: 19999.99, bonus: 398 },
    { label: '₹20,000 – ₹50,000', minAmount: 20000, maxAmount: 50000, bonus: 698 },
    { label: '₹50,001 – ₹1,00,000', minAmount: 50000.01, maxAmount: 100000, bonus: 1298 },
  ],
  3: [
    { label: '₹8,000 – ₹14,000', minAmount: 8000, maxAmount: 14999.99, bonus: 198 },
    { label: '₹15,000 – ₹19,999', minAmount: 15000, maxAmount: 19999.99, bonus: 298 },
    { label: '₹20,000 – ₹50,000', minAmount: 20000, maxAmount: 50000, bonus: 398 },
    { label: '₹50,001 – ₹1,00,000', minAmount: 50000.01, maxAmount: 100000, bonus: 698 },
  ],
};

export function resolveType1AgentLevel(
  activeMembers: number,
  dailyDepositTotal: number
): AgentType1SalaryTier | null {
  let matched: AgentType1SalaryTier | null = null;
  for (const tier of AGENT_TYPE1_SALARY_TIERS) {
    if (activeMembers >= tier.minActiveMembers && dailyDepositTotal >= tier.minDailyDeposit) {
      matched = tier;
    }
  }
  return matched;
}

export function resolveType2DepositBonus(
  rechargeOrdinal: number,
  depositAmount: number
): AgentType2DepositBracket | null {
  if (rechargeOrdinal !== 1 && rechargeOrdinal !== 2 && rechargeOrdinal !== 3) {
    return null;
  }
  if (!Number.isFinite(depositAmount) || depositAmount <= 0) {
    return null;
  }
  const brackets = AGENT_TYPE2_DEPOSIT_TIERS[rechargeOrdinal];
  for (const b of brackets) {
    if (depositAmount >= b.minAmount && depositAmount <= b.maxAmount) {
      return b;
    }
  }
  // If deposit exceeds highest bracket cap (100,000), apply the top bracket for that recharge ordinal
  const top = brackets[brackets.length - 1];
  if (top && depositAmount > top.maxAmount) {
    return top;
  }
  return null;
}

// =========================================================================
// INOUT GAMES INTEGRATION — ALL 88 GAMES (#1 TO #88)
// =========================================================================
export type InOutGameCategory = 'chicken' | 'crash' | 'instant' | 'slots';

export interface InOutGameCatalogItem {
  order: number;
  id: string;
  title: string;
  gameMode: string;
  category?: InOutGameCategory;
  imageUrl: string;
  fallbackUrl?: string;
  rtp: string;
  rtpValue: number;
}

export const INOUT_CHICKEN_SERIES_GAMES: InOutGameCatalogItem[] = [
  {
    order: 1,
    id: 'inout-chicken-road',
    title: 'Chicken Road',
    gameMode: 'chicken-road',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1x6fNlBGmzdl2CqlW8MQu01JibxZRO9KO=w360',
    rtp: '98.0%',
    rtpValue: 98.0,
  },
  {
    order: 2,
    id: 'inout-chicken-road-two',
    title: 'Chicken Road 2',
    gameMode: 'chicken-road-two',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1DWh-9NGni3Os-9B7waKBiv9UXjcn2e6d=w360',
    rtp: '98.0%',
    rtpValue: 98.0,
  },
  {
    order: 3,
    id: 'inout-chicken-road-gold',
    title: 'Chicken Road Gold',
    gameMode: 'chicken-road-gold',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1c6WI11CNCWdcitd2Ae2V0_SgD9aXQdAU=w360',
    rtp: '97.8%',
    rtpValue: 97.8,
  },
  {
    order: 4,
    id: 'inout-chicken-road-vegas',
    title: 'Chicken Road Vegas',
    gameMode: 'chicken-road-vegas',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1FsDiNI1kbawIqahPRZnHXAPB_4Gu12eU=w360',
    rtp: '97.5%',
    rtpValue: 97.5,
  },
  {
    order: 5,
    id: 'inout-chicken-road-bonus',
    title: 'Chicken Road Bonus',
    gameMode: 'chicken-road-bonus',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1mtrdITXITPLTtbSwHe1N7a4wR_UXPZFR=w360',
    rtp: '97.6%',
    rtpValue: 97.6,
  },
  {
    order: 6,
    id: 'inout-chicken-road-two-bonus',
    title: 'Chicken Road Two Bonus',
    gameMode: 'chicken-road-two-bonus',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/17eg_QIDGkE_yxfGJi4fAQMhQLdqNDD7D=w360',
    rtp: '97.9%',
    rtpValue: 97.9,
  },
  {
    order: 7,
    id: 'inout-chicken-road-new-year',
    title: 'Chicken Ice',
    gameMode: 'chicken-road-new-year',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1GD_dSxKp1y3axn45KOhJAjGJU97mVnN9=w360',
    rtp: '97.4%',
    rtpValue: 97.4,
  },
  {
    order: 8,
    id: 'inout-chicken-road-race',
    title: 'Chicken Race',
    gameMode: 'chicken-road-race',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1zCvQFzSwJJbfGvlt00G81Gp0xe3aD7An=w360',
    rtp: '97.5%',
    rtpValue: 97.5,
  },
  {
    order: 9,
    id: 'inout-chicken-road-zombies',
    title: 'Chicken Zombies',
    gameMode: 'chicken-road-zombies',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1eMUNSVJr6r4uW6pyvK_vZjD70XDxHUnS=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
  {
    order: 10,
    id: 'inout-chicken-royal',
    title: 'Chicken Royal',
    gameMode: 'chicken-royal',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1nZie66P2CLvmq4-KIqZB2i10UypKcbLZ=w360',
    rtp: '97.6%',
    rtpValue: 97.6,
  },
  {
    order: 11,
    id: 'inout-chicken-coin',
    title: 'Chicken Coin',
    gameMode: 'chicken-coin',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1nJ194zg_S_3TOIaQetAKdQerTfapP63Z=w360',
    rtp: '97.4%',
    rtpValue: 97.4,
  },
  {
    order: 12,
    id: 'inout-chicken-banana',
    title: 'Chicken Banana',
    gameMode: 'chicken-banana',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/12vdpLIzQumXFGwfmjVqxddCbO5p2rVcW=w360',
    rtp: '97.5%',
    rtpValue: 97.5,
  },
  {
    order: 13,
    id: 'inout-chicken-shoot',
    title: 'Chicken Shoot',
    gameMode: 'chicken-shoot',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1sf_T2Z9Lk8tumIANBGqqXHpTCtBZSFIF=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 14,
    id: 'inout-rabbit-road',
    title: 'Rabbit Road',
    gameMode: 'rabbit-road-inout',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/101P4w7zz5TXEexA7UMugHI1gYw6YbBym=w360',
    rtp: '97.7%',
    rtpValue: 97.7,
  },
  {
    order: 15,
    id: 'inout-cricket-road',
    title: 'Cricket Road',
    gameMode: 'cricket-road',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1kmPB9v2VZQopEfWckVAQ40osa8WfI0hn=w360',
    rtp: '97.8%',
    rtpValue: 97.8,
  },
  {
    order: 16,
    id: 'inout-fish-road',
    title: 'Fish Road',
    gameMode: 'fish-road-v1',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1P6FV59TH9sTpTSHyagKPuFnUjNOjp5ik=w360',
    rtp: '97.5%',
    rtpValue: 97.5,
  },
  {
    order: 17,
    id: 'inout-frog-road',
    title: 'Frog Road',
    gameMode: 'peperoad',
    category: 'chicken',
    imageUrl: 'https://lh3.googleusercontent.com/d/1EAfEVyN0EvvdKR2F0tcrtlGgy_4mt2to=w360',
    rtp: '97.6%',
    rtpValue: 97.6,
  },
];

export const INOUT_CRASH_AVIATION_GAMES: InOutGameCatalogItem[] = [
  {
    order: 18,
    id: 'inout-crash',
    title: 'Crash',
    gameMode: 'crash',
    category: 'crash',
    imageUrl: 'https://lh3.googleusercontent.com/d/1TeTQJeo0q43mcCHp-dHhaqB31JdmyxFq=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 19,
    id: 'inout-aviafly',
    title: 'Aviafly',
    gameMode: 'aviafly',
    category: 'crash',
    imageUrl: 'https://lh3.googleusercontent.com/d/1DflwNWuaKT8AZHRh-hukSpbHExFC8lr6=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 20,
    id: 'inout-aviafly-two',
    title: 'AVIAFLY 2',
    gameMode: 'aviafly-two',
    category: 'crash',
    imageUrl: 'https://lh3.googleusercontent.com/d/1Yc5xpB6rmOvQcGyzxE_VBb-3YIXXQS7J=w360',
    rtp: '97.5%',
    rtpValue: 97.5,
  },
  {
    order: 21,
    id: 'inout-avia-wheel',
    title: 'Avia Wheel',
    gameMode: 'avia-wheel',
    category: 'crash',
    imageUrl: 'https://lh3.googleusercontent.com/d/1JQJqy2I5qQwkKfFyZP5RRx4NTnc4Pcis=w360',
    rtp: '96.9%',
    rtpValue: 96.9,
  },
  {
    order: 22,
    id: 'inout-limbo',
    title: 'Limbo',
    gameMode: 'limbo',
    category: 'crash',
    imageUrl: 'https://lh3.googleusercontent.com/d/1WBKZYR5c5L0WFPrc1nEeK_jYpaRMR1qy=w360',
    rtp: '97.4%',
    rtpValue: 97.4,
  },
  {
    order: 23,
    id: 'inout-diver',
    title: 'Diver',
    gameMode: 'diver',
    category: 'crash',
    imageUrl: 'https://lh3.googleusercontent.com/d/1rQ-7i39gPksJb9LrJZk6Hpe5v3OZSTq8=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 24,
    id: 'inout-sugar-daddy',
    title: 'Sugar Daddy',
    gameMode: 'sugar-daddy',
    category: 'crash',
    imageUrl: 'https://lh3.googleusercontent.com/d/1I3MFkBA1ADkpC_yvT_74xcosjOM0NyWN=w360',
    rtp: '96.8%',
    rtpValue: 96.8,
  },
  {
    order: 25,
    id: 'inout-ballonix',
    title: 'BalloniX',
    gameMode: 'ballonix',
    category: 'crash',
    imageUrl: 'https://lh3.googleusercontent.com/d/139WPl6nAiAHI8dZmPTtuZNA9UKr07cfo=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
];

export const INOUT_INSTANT_GAMES: InOutGameCatalogItem[] = [
  {
    order: 26,
    id: 'inout-platform-mines',
    title: 'Mines',
    gameMode: 'platform-mines',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1y4PXpPe7t3paftV6-ez3A1aWGZTzNYwr=w360',
    rtp: '97.5%',
    rtpValue: 97.5,
  },
  {
    order: 27,
    id: 'inout-lucky-mines',
    title: 'Lucky Mines',
    gameMode: 'lucky-mines',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1CKSIi-uHHrBzfdtgPYFbmPvLI8obTkGT=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
  {
    order: 28,
    id: 'inout-hot-mines',
    title: 'Hot-mines',
    gameMode: 'hot-mines',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1NJu7ehhBC6NcWArUeDeH8qzEguFu4NRU=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 29,
    id: 'inout-plinko',
    title: 'Plinko 1000',
    gameMode: 'plinko',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/19AQvqxNgw4KmNubmDk62SbOgrOdzusP_=w360',
    rtp: '98.0%',
    rtpValue: 98.0,
  },
  {
    order: 30,
    id: 'inout-plinko-aztec',
    title: 'Plinko AZTEC',
    gameMode: 'plinko-aztec',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1pVFIX6g76zxOEEhxgk_6kdsGk9etHRsW=w360',
    rtp: '97.6%',
    rtpValue: 97.6,
  },
  {
    order: 31,
    id: 'inout-tower',
    title: 'Tower',
    gameMode: 'tower',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1IeKGm7iP6vgJiwX66p1VaWUbb4bIKn3v=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 32,
    id: 'inout-tower-dash',
    title: 'Tower Dash',
    gameMode: 'tower-dash',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1lCey81X8VbB3rX-RoQajuds1EKB0_o7R=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 33,
    id: 'inout-goblin-tower',
    title: 'Goblin-tower',
    gameMode: 'goblin-tower',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1OoIqKALNiHDQswJHN2vOwcvmbgrxLEuv=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 34,
    id: 'inout-stairs',
    title: 'Stairs',
    gameMode: 'stairs',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1o3kqjmJYl8LBCJp1UmIPtYsbp38u6DW8=w360',
    rtp: '97.4%',
    rtpValue: 97.4,
  },
  {
    order: 35,
    id: 'inout-roulette',
    title: 'Roulette',
    gameMode: 'roulette',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1kosqyJgDL7uzKt6JdmCtSXlrWLB04_UU=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
  {
    order: 36,
    id: 'inout-keno',
    title: 'Sweet Keno',
    gameMode: 'keno',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1amoTgGZPHgJ7zI7picy8vz0DD3mjul9k=w360',
    rtp: '96.8%',
    rtpValue: 96.8,
  },
  {
    order: 37,
    id: 'inout-coinflip',
    title: 'Coinflip',
    gameMode: 'coinflip',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1iPnGcNaUOd2d1UceT95zeCS3BA71rbUJ=w360',
    rtp: '97.5%',
    rtpValue: 97.5,
  },
  {
    order: 38,
    id: 'inout-robo-dice',
    title: 'Robo Dice',
    gameMode: 'robo-dice',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1FhQnlhGtpZpbMKYtnyrpyEZ1_HLh0Jto=w360',
    rtp: '97.4%',
    rtpValue: 97.4,
  },
  {
    order: 39,
    id: 'inout-new-hilo',
    title: 'New Hilo',
    gameMode: 'new-hilo',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/137L6nOCKrY_pLIIDODr56WUZOvLU0VoK=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 40,
    id: 'inout-new-double',
    title: 'New Double',
    gameMode: 'new-double',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1Nq-Sfzm0E83TQ88YozP8_dN7F9za9TUd=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 41,
    id: 'inout-wheel',
    title: 'Wheel',
    gameMode: 'wheel',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1VS_dBXnd1pkLWjeXKP1RP7PL6Z1VI5LU=w360',
    rtp: '96.9%',
    rtpValue: 96.9,
  },
  {
    order: 42,
    id: 'inout-wheel-out',
    title: 'Wheel Out',
    gameMode: 'wheel-out',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1snfpJeQnm0PHW4rfRpT6tsvcY4Vy-tEZ=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 43,
    id: 'inout-triple',
    title: 'Triple',
    gameMode: 'triple',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1xjjLCUH2SPAw6wdfRLlJCKU1KRTiZRhG=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 44,
    id: 'inout-cryptos',
    title: 'Cryptos',
    gameMode: 'cryptos',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1BksQV7EaJwtqUaioGrO4iMw7oOqDUzjh=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
  {
    order: 45,
    id: 'inout-twist',
    title: 'Twist',
    gameMode: 'twist',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1kfo6pHcdNc5FANwibrs0zG-Rv_i3Y9nJ=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 46,
    id: 'inout-twist-san-quentin',
    title: 'Twist San Quentin',
    gameMode: 'twist-san-quentin',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1sjj4v8KH0t1cYMppToRDQdFtGyuabGj0=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 47,
    id: 'inout-twist-new-year',
    title: 'Twist New Year',
    gameMode: 'twist-new-year',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1nc4cUXXRz4H-BA3QAA2WDGx-3GIHJYVy=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 48,
    id: 'inout-squid-game',
    title: 'Squid Gamebler',
    gameMode: 'squid-game',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/14m-9HgHOcMsQuO19OieRy16bMVBkrzEq=w360',
    rtp: '97.4%',
    rtpValue: 97.4,
  },
  {
    order: 49,
    id: 'inout-forest-fortune-v1',
    title: 'Forest Arrow',
    gameMode: 'forest-fortune-v1',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1XNhtqyv-8a3AVa2Qvcon3GlwQoLHDwLG=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
  {
    order: 50,
    id: 'inout-penalty-unlimited',
    title: 'Penalty Unlimited',
    gameMode: 'penalty-unlimited',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1eyXVm0TgYwhxudoi1vfbcS6HBouSmapT=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 51,
    id: 'inout-penalty-nations-cup',
    title: 'Penalty National Cup',
    gameMode: 'penalty-nations-cup',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/13uajpG9XXSWVOBFgVXGM244GL-A4M-OK=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 52,
    id: 'inout-rock-paper-scissors',
    title: 'Rock Paper Scissors',
    gameMode: 'rock-paper-scissors',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1ZQ_S-RZ04rXrckZzs0mo4oKHteR75WbN=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 53,
    id: 'inout-joker-poker',
    title: 'Joker Poker',
    gameMode: 'joker-poker',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1QL86ttmcKrL_1H_7LljVEMerXgfxowKU=w360',
    rtp: '97.5%',
    rtpValue: 97.5,
  },
  {
    order: 54,
    id: 'inout-bubbles',
    title: 'Bubbles',
    gameMode: 'bubbles',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1XbNk8T11LtnxpwJCDnXnCejGwyoP9iq7=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 55,
    id: 'inout-bounce-ball',
    title: 'Bounce Ball',
    gameMode: 'bounce-ball',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1JmXub5joaShMyUwn4Wr9qUZF7t2wCMlV=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 56,
    id: 'inout-pulsar',
    title: 'Pulsar',
    gameMode: 'pulsar',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/12i7KAjv0w2QWiOiP02H0I7pFsb8GsTRR=w360',
    rtp: '97.4%',
    rtpValue: 97.4,
  },
  {
    order: 57,
    id: 'inout-ko-million',
    title: 'KO-Million',
    gameMode: 'ko-million',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1g_F2SsaHbknvY_rDIREfEXqS9raaT4U2=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 58,
    id: 'inout-overtake',
    title: 'Overtake',
    gameMode: 'overtake',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1QmUbTXCpRDoRUt3HxhHTUoxVjCPxH9fQ=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
  {
    order: 59,
    id: 'inout-aztec-totem',
    title: 'Aztec Totem',
    gameMode: 'aztec-totem',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1Sbsg-Pt6Jr447WkBzy9lOjSVabbtzenI=w360',
    rtp: '96.9%',
    rtpValue: 96.9,
  },
  {
    order: 60,
    id: 'inout-aztec-gold-idol',
    title: 'Aztec Gold Idol',
    gameMode: 'aztec-gold-idol',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1uwJeHLDo_GxKfyG8WWYIMwzEFkc9dg4m=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 61,
    id: 'inout-megablock',
    title: 'MegaBlock',
    gameMode: 'megablock',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1ldINkQ0Jmgo1C-fDioiY7jGbppK45hw5=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 62,
    id: 'inout-megablock-empire',
    title: 'MegaBlock Empire',
    gameMode: 'megablock-empire',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1kZeMAcHBIuwgmZNLaod3DNMy0QshLw10=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
  {
    order: 63,
    id: 'inout-drop-the-billionaire',
    title: 'Drop The Billionaire',
    gameMode: 'drop-the-billionaire',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1gBUDHWTu0xXBRE2KsLpaIxl1n66sgG-Z=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 64,
    id: 'inout-knife-rush',
    title: 'Knife Rush',
    gameMode: 'knife-rush',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1k9VoqaEbYZOhy8-J4Wzy8G0BMdYbjn_R=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 65,
    id: 'inout-lucky-drop',
    title: 'Lucky Drop',
    gameMode: 'lucky-drop',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1934JWReL23HxjyujA7K7t80xP1FQHPvw=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 66,
    id: 'inout-fish-boom',
    title: 'Fish Boom',
    gameMode: 'fish-boom',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/14f4r2U7YUl5FCbyQzhtzKjyRavdCYm_Z=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 67,
    id: 'inout-topo-mole',
    title: 'Topo Mole',
    gameMode: 'topo-mole',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1wT6x7JGoYW2_YKLvoe-OeWjDACzytfOO=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 68,
    id: 'inout-jumper',
    title: 'Jumper',
    gameMode: 'jumper',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1YBvA_gdl1cf2sMxCly21mCJXFHjm-Q6L=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
  {
    order: 69,
    id: 'inout-luckyducky',
    title: 'Lucky Ducky',
    gameMode: 'luckyducky',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1iw4R82iaBVB-QmPhuktTuxokt0AyW1yI=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 70,
    id: 'inout-mine-slot',
    title: 'Mine Slot',
    gameMode: 'mine-slot',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1N-wTIiQyPtlMey_mZLvMALNHNvuzkzje=w360',
    rtp: '96.9%',
    rtpValue: 96.9,
  },
  {
    order: 71,
    id: 'inout-pengu-sport',
    title: 'Pengu Sport',
    gameMode: 'pengu-sport',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/16_l8RpiIgmCAAS2WU-WfXBqli8ZxphG-=w360',
    rtp: '97.4%',
    rtpValue: 97.4,
  },
  {
    order: 72,
    id: 'inout-hamster-run',
    title: 'Hamster Run',
    gameMode: 'hamster-run',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1PHdODqMMrJVtbTuuqrgPreCi29cC54ZG=w360',
    rtp: '97.5%',
    rtpValue: 97.5,
  },
  {
    order: 73,
    id: 'inout-ice-fish',
    title: 'Ice Fish',
    gameMode: 'ice-fish',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/11mfSPpEt4EZOh31-0_uVj767P7Xmuktd=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 74,
    id: 'inout-jogo-do-bicho',
    title: 'Jogo Do Bicho',
    gameMode: 'jogo-do-bicho',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1aNQpGfCDxDvWbbz8-E7hAlDcpGREUsQd=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 75,
    id: 'inout-frog-jump',
    title: 'Frog Jump',
    gameMode: 'frog-jump',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1wwSDl0v44aHmJC5cN523YZuOxn4DcHW4=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 76,
    id: 'inout-angry-monkey',
    title: 'Angry Monkey',
    gameMode: 'angry-monkey',
    category: 'instant',
    imageUrl: 'https://lh3.googleusercontent.com/d/1AALeHr8E0MvuP3ewVJKG03AnO9XHORQD=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
];

export const INOUT_SLOTS_GAMES: InOutGameCatalogItem[] = [
  {
    order: 77,
    id: 'inout-jokers-clash',
    title: 'Joker Clash',
    gameMode: 'jokers-clash',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/178ZuoNVn87HSoMDMyR2ciwiabaUuAVUG=w360',
    rtp: '96.8%',
    rtpValue: 96.8,
  },
  {
    order: 78,
    id: 'inout-zeus-flip',
    title: 'Zeus Flip',
    gameMode: 'zeus-flip',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/1dXgeIagnY7to5LyfTXbvrfRbuikHj7HJ=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 79,
    id: 'inout-royal-drop',
    title: 'Royal Drop',
    gameMode: 'royal-drop',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/1ZC9IgxQ0VcwZ-aDI253KZaSkT4mYtXTS=w360',
    rtp: '96.9%',
    rtpValue: 96.9,
  },
  {
    order: 80,
    id: 'inout-rump-and-halloween',
    title: 'Rump and Halloween',
    gameMode: 'rump-and-halloween',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/13QLeHEXjiSDz3ULgRL3xXadhC_JgKw3l=w360',
    rtp: '96.7%',
    rtpValue: 96.7,
  },
  {
    order: 81,
    id: 'inout-fruit-love-fever',
    title: 'Fruit Love Fever',
    gameMode: 'fruit-love-fever',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/12y3yJ_uVHCZxI_oubySeyxauAA5HzdOs=w360',
    rtp: '97.0%',
    rtpValue: 97.0,
  },
  {
    order: 82,
    id: 'inout-dragon-pots',
    title: 'Dragon Pots',
    gameMode: 'dragon-pots',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/1dDB9BpaNmT8Es6Q9REvXoKadBiXtrnby=w360',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
  {
    order: 83,
    id: 'inout-joker-pyre',
    title: 'Joker Pyre',
    gameMode: 'joker-pyre',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/1tfRWhIH0wWUEuw8WEgCGPCVBpf6gGqRL=w360',
    rtp: '96.9%',
    rtpValue: 96.9,
  },
  {
    order: 84,
    id: 'inout-mine-slot-halloween',
    title: 'Mine Slot Halloween',
    gameMode: 'mine-slot-halloween',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/1es95rjT7xUwAVIcsMGsO14JwIyMcKMJQ=w360',
    rtp: '96.8%',
    rtpValue: 96.8,
  },
  {
    order: 85,
    id: 'inout-craft-and-drop',
    title: 'Craft and Drop',
    gameMode: 'craft-and-drop',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/1xe7PDOG4fmk_cH1DdwfIDqRkvMm-l0n9=w360',
    rtp: '97.1%',
    rtpValue: 97.1,
  },
  {
    order: 86,
    id: 'inout-grand-hustle',
    title: 'Grand Hustle',
    gameMode: 'grand-hustle',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/1Of8uc_diJPlzOVkrMcvG461gm7bWJQ0z=w360',
    rtp: '97.3%',
    rtpValue: 97.3,
  },
  {
    order: 87,
    id: 'inout-rump-and-friends',
    title: 'Rump & Friends',
    gameMode: 'rump-and-friends',
    category: 'slots',
    imageUrl: 'https://lh3.googleusercontent.com/d/1x3tQ1AOtndrGko2GdDRt-MiR_CxLH0GB=w360',
    rtp: '96.9%',
    rtpValue: 96.9,
  },
  {
    order: 88,
    id: 'inout-mine-slot-two',
    title: 'Mine Slot 2',
    gameMode: 'mine-slot-two',
    category: 'slots',
    imageUrl: 'https://iili.io/onh3giN.md.jpg',
    rtp: '97.2%',
    rtpValue: 97.2,
  },
];

export const INOUT_ALL_GAMES: InOutGameCatalogItem[] = [
  ...INOUT_CHICKEN_SERIES_GAMES,
  ...INOUT_CRASH_AVIATION_GAMES,
  ...INOUT_INSTANT_GAMES,
  ...INOUT_SLOTS_GAMES,
];

export interface InOutGameLaunchResponse {
  url: string;
  gameMode: string;
  title: string;
  isDemo: boolean;
  currency: 'INR' | 'DEMO';
  account: AccountSummary | null;
}

