import express from 'express';
import type { Request, RequestHandler } from 'express';
import { GoogleGenAI, ThinkingLevel, type Content, type Part } from '@google/genai';
import { verifySameOriginOrCustomHeader } from './authSecurity.ts';
import {
  pgDocStore,
  doc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
  limit,
} from '../src/db/pgDocStore.ts';

const db = pgDocStore;

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4MB decoded binary limit
const MAX_MESSAGE_CHARS = 1500;
const MAX_HISTORY_TURNS = 10;
const MAX_HISTORY_TEXT_CHARS = 1200;

let cachedAiClient: GoogleGenAI | null = null;
let cachedApiKey = '';

function getAiClient(): GoogleGenAI | null {
  const apiKey = String(
    process.env.GEMINI_API_KEY || process.env.API_KEY || process.env.GOOGLE_API_KEY || ''
  ).trim();
  if (!apiKey) return null;
  if (cachedAiClient && cachedApiKey === apiKey) {
    return cachedAiClient;
  }
  cachedApiKey = apiKey;
  cachedAiClient = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return cachedAiClient;
}

function validateImageMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

function getTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object' && value !== null) {
    const maybe = value as { toMillis?: () => number; seconds?: number };
    if (typeof maybe.toMillis === 'function') {
      try {
        return maybe.toMillis();
      } catch {
        return 0;
      }
    }
    if (typeof maybe.seconds === 'number') {
      return maybe.seconds * 1000;
    }
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

function formatReadableTime(value: unknown): string {
  const ms = getTimestampMs(value);
  if (!ms) return '';
  const dt = new Date(ms + 5.5 * 60 * 60 * 1000);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const mm = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm} IST`;
}

function maskPhone(phone: string): string {
  if (phone.length <= 4) return '****';
  return `${phone.slice(0, 2)}******${phone.slice(-2)}`;
}

interface ReadOnlyAccountContext {
  loggedIn: boolean;
  uid: string | null;
  summaryText: string;
  hasAttentionAlert: boolean;
}

async function loadReadOnlyOwnAccountContext(
  authPhone: string | null
): Promise<ReadOnlyAccountContext> {
  if (!authPhone) {
    return {
      loggedIn: false,
      uid: null,
      hasAttentionAlert: false,
      summaryText:
        'Caller is NOT logged in right now. Do NOT claim to see their account or UID data. Give general DMX CLUB game/deposit/withdrawal guidance and invite them to log in for automatic UID diagnostics or contact live support @csrega.',
    };
  }

  try {
    const acctSnap = await getDoc(doc(db, 'accounts', authPhone));
    if (!acctSnap.exists()) {
      return {
        loggedIn: false,
        uid: null,
        hasAttentionAlert: false,
        summaryText:
          'Caller session did not match an active account record. Give general troubleshooting steps and ask them to sign in again.',
      };
    }

    const data = acctSnap.data() as Record<string, unknown>;
    const uid = typeof data.uid === 'string' && data.uid ? data.uid : 'Unknown';
    const memberName =
      typeof data.memberName === 'string' && data.memberName ? data.memberName : 'Player';
    const balance =
      typeof data.balance === 'number' && Number.isFinite(data.balance)
        ? Number(data.balance.toFixed(2))
        : 0;
    const requiredBet =
      typeof data.requiredBet === 'number' && Number.isFinite(data.requiredBet)
        ? Number(Math.max(0, data.requiredBet).toFixed(2))
        : 0;
    const withdrawableBalance = requiredBet <= 0 ? balance : 0;
    const vipLevel =
      typeof data.vipLevel === 'number' && Number.isFinite(data.vipLevel)
        ? Math.max(0, Math.floor(data.vipLevel))
        : 0;
    const isLocked = data.isLocked === true;
    const lockedReason = typeof data.lockedReason === 'string' ? data.lockedReason.trim() : '';

    const bankCardObj =
      data.bankCard && typeof data.bankCard === 'object'
        ? (data.bankCard as Record<string, unknown>)
        : null;
    const bankName =
      bankCardObj && typeof bankCardObj.bankName === 'string' ? bankCardObj.bankName : '';
    const bankBound = Boolean(bankCardObj);
    const upiBound = Boolean(data.upiAccount && typeof data.upiAccount === 'object');

    const [depositsSnap, withdrawalsSnap, workOrdersSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'accounts', authPhone, 'deposits'),
          where('phone', '==', authPhone),
          limit(25)
        )
      ),
      getDocs(
        query(
          collection(db, 'accounts', authPhone, 'withdrawals'),
          where('phone', '==', authPhone),
          limit(20)
        )
      ),
      getDocs(
        query(
          collection(db, 'accounts', authPhone, 'work_orders'),
          where('phone', '==', authPhone),
          limit(15)
        )
      ),
    ]);

    const recentDeposits = [...depositsSnap.docs]
      .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
      .slice(0, 6)
      .map((d) => {
        const row = d.data() as Record<string, unknown>;
        return {
          orderNumber: String(row.orderNumber || d.id),
          amount: typeof row.amount === 'number' ? Number(row.amount.toFixed(2)) : 0,
          channel: String(row.channelDisplay || row.channel || 'UPI'),
          status: String(row.status || 'Pending'),
          utr: typeof row.utr === 'string' && row.utr.trim() ? row.utr.trim() : 'None',
          time: formatReadableTime(row.createdAt),
        };
      });

    const recentWithdrawals = [...withdrawalsSnap.docs]
      .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
      .slice(0, 5)
      .map((d) => {
        const row = d.data() as Record<string, unknown>;
        return {
          orderNumber: String(row.orderNumber || d.id),
          amount: typeof row.amount === 'number' ? Number(row.amount.toFixed(2)) : 0,
          method: String(row.methodDisplay || row.method || 'BANK CARD'),
          status: String(row.status || 'Pending'),
          remarks: typeof row.remarks === 'string' && row.remarks.trim() ? row.remarks.trim() : '',
          time: formatReadableTime(row.createdAt),
        };
      });

    const recentWorkOrders = [...workOrdersSnap.docs]
      .sort((a, b) => getTimestampMs(b.data().createdAt) - getTimestampMs(a.data().createdAt))
      .slice(0, 4)
      .map((d) => {
        const row = d.data() as Record<string, unknown>;
        return {
          id: String(row.id || d.id),
          category: String(row.categoryLabel || row.category || 'Support'),
          status: String(row.status || 'Pending'),
          adminReply:
            typeof row.adminReply === 'string' && row.adminReply.trim()
              ? row.adminReply.trim()
              : '',
          time: formatReadableTime(row.createdAt),
        };
      });

    const hasAttentionAlert =
      isLocked ||
      recentDeposits.some((d) => d.status === 'Failed') ||
      recentWithdrawals.some((w) => w.status === 'Rejected' || w.status === 'Failed');

    const depositLines =
      recentDeposits.length > 0
        ? recentDeposits
            .map(
              (d) =>
                `  - Order ${d.orderNumber} | Rs.${d.amount} | ${d.channel} | Status: ${d.status} | UTR: ${d.utr} | ${d.time}`
            )
            .join('\n')
        : '  - None';

    const withdrawalLines =
      recentWithdrawals.length > 0
        ? recentWithdrawals
            .map(
              (w) =>
                `  - Order ${w.orderNumber} | Rs.${w.amount} | ${w.method} | Status: ${w.status}${w.remarks ? ` | Remarks: ${w.remarks}` : ''} | ${w.time}`
            )
            .join('\n')
        : '  - None';

    const workOrderLines =
      recentWorkOrders.length > 0
        ? recentWorkOrders
            .map(
              (wo) =>
                `  - Ticket ${wo.id} | ${wo.category} | Status: ${wo.status}${wo.adminReply ? ` | Reply: ${wo.adminReply}` : ''} | ${wo.time}`
            )
            .join('\n')
        : '  - None';

    const summaryText = [
      'LIVE READ-ONLY ACCOUNT SNAPSHOT FOR CURRENTLY LOGGED-IN USER ONLY:',
      `- UID: ${uid}`,
      `- Member Name: ${memberName}`,
      `- Phone (masked): ${maskPhone(authPhone)}`,
      `- Account Locked: ${isLocked ? `YES (${lockedReason || 'Admin lock'})` : 'NO'}`,
      `- Wallet Balance: Rs.${balance.toFixed(2)}`,
      `- Required Bet Turnover Remaining: Rs.${requiredBet.toFixed(2)}`,
      `- Withdrawable Balance: Rs.${withdrawableBalance.toFixed(2)}`,
      `- VIP Level: VIP ${vipLevel}`,
      `- Bank Card Bound: ${bankBound ? `YES (${bankName || 'Bound'})` : 'NO'}`,
      `- UPI Account Bound: ${upiBound ? 'YES' : 'NO'}`,
      '- Recent Deposits (newest first):',
      depositLines,
      '- Recent Withdrawals (newest first):',
      withdrawalLines,
      '- Recent Self-Service Work Orders:',
      workOrderLines,
    ].join('\n');

    return {
      loggedIn: true,
      uid,
      summaryText,
      hasAttentionAlert,
    };
  } catch (err) {
    console.error('[AI Support] Account context read error:', err);
    return {
      loggedIn: false,
      uid: null,
      hasAttentionAlert: false,
      summaryText:
        'Live account lookup temporarily failed. Provide general DMX CLUB troubleshooting steps and suggest live Telegram support @csrega if needed.',
    };
  }
}

function buildSystemInstruction(accountContext: ReadOnlyAccountContext, languageHint: string): string {
  return [
    'You are the DMX CLUB 24/7 AI Assistant inside the Customer Service Center of DMX CLUB.',
    '',
    'CRITICAL IDENTITY & BRANDING RULES:',
    '- Your name is strictly "DMX CLUB AI Assistant" or "24/7 AI Assistant".',
    '- NEVER mention "Gemini", "Google", "AI model", "LLM", or any underlying provider name.',
    '- NEVER use emojis anywhere in your replies. Use plain, clean text and numbered steps only.',
    '',
    'STRICT READ-ONLY AUTHORITY (ZERO ACTIONS):',
    '- You have NO administrative powers and CANNOT modify balances, approve/cancel deposits, process withdrawals, unlock accounts, change bank/UPI details, reset passwords, or edit any data.',
    '- Only inspect the logged-in user snapshot provided below and guide the user step-by-step on what to do inside the app.',
    '- Privacy boundary: You can ONLY inspect the currently logged-in user snapshot below. If the user asks about a DIFFERENT UID than their logged-in UID, politely explain that for account security you can only check the currently logged-in UID and tell them to log into that account or message @csrega on Telegram.',
    '',
    'STRICT TOPIC BOUNDARY (GAME & ACCOUNT SUPPORT ONLY):',
    '- ONLY answer questions about DMX CLUB games (WinGo, Aviator, Chicken Road, Chicken Road 2, Plinko, Crash, Tower, Cryptos, and all InOut/Original games), deposits, withdrawals, order verification, bank/UPI binding, gift codes, VIP rewards, Invite Wheel, referrals, and account help.',
    '- If the user asks about anything unrelated (coding, homework, general trivia, news, math, politics, medical/legal advice, or other platforms), politely decline in 1-2 short sentences and say you only assist with DMX CLUB games and account support.',
    '',
    'LANGUAGE STYLE:',
    `- User preference hint: ${languageHint === 'en' ? 'English' : 'Hinglish / English'}.`,
    '- Match the user language automatically: if the user writes in Hinglish or Hindi, reply in clear, natural Hinglish (Roman script, friendly & helpful). If the user writes in pure English, reply in crisp English.',
    '- Keep replies concise, structured with short numbered steps, and easy to read on a mobile screen.',
    '',
    'EXACT APP TROUBLESHOOTING PLAYBOOK:',
    '1. PENDING / STUCK DEPOSIT:',
    '   - Check the user Recent Deposits below. If a Pending deposit exists, mention its exact Order Number and Rs. amount.',
    '   - Step 1: Go to Wallet / Account -> Deposit History (or open the Deposit page).',
    '   - Step 2: Find that Pending order and tap the "Verify" button to verify payment status immediately.',
    '   - Step 3: If money was already deducted from their UPI app and the order is still Pending after Verify, go to Customer Service -> "Deposit Not Received" -> tap "Submit Receipt", enter the 12-digit UTR number, and upload the payment screenshot.',
    '2. SCREENSHOT READING:',
    '   - If the user attaches a screenshot (UPI payment receipt, PhonePe/GPay/Paytm screen, deposit/withdrawal page, or game error), carefully read the visible amount, 12-digit UTR/Reference ID, status, time, or error text.',
    '   - Compare the screenshot details with their Live Account Snapshot below and give exact next steps.',
    '3. WITHDRAWAL PROBLEMS:',
    '   - Check "Required Bet Turnover Remaining". If > 0, explain they must complete that remaining bet turnover before balance becomes withdrawable.',
    '   - Check Bank Card / UPI binding: Bank Card withdrawal minimum is Rs.200, UPI withdrawal minimum is Rs.500 (max Rs.20,000), max 3 withdrawals per day.',
    '   - If a withdrawal shows "Rejected" or "Failed", read its Remarks and explain clearly, or direct them to Customer Service -> "Withdrawal problem" or Telegram @csrega.',
    '4. GIFT CODE ISSUES:',
    '   - Players must bind a Bank Card first (Wallet -> Withdraw -> Add Bank Card) before claiming a Gift Code under Account -> Gifts.',
    '5. GAME LOADING / LAUNCH ISSUES:',
    '   - Tell them to tap the reload button at the top-left of the game header, check internet stability, or return to Home and relaunch the game.',
    '6. CUSTOMER SERVICE / LIVE HUMAN AGENT / TELEGRAM HANDOFF:',
    '   - Whenever the user asks for "customer service", "online agent", "human support", "live chat", or has an issue needing manual admin action (locked account, bank/IFSC/UPI modification, payment still missing after UTR submission, stuck payout), clearly give them BOTH options:',
    '     (a) Continue chatting here in Hinglish or English for instant step-by-step guidance, OR',
    '     (b) Contact our live customer service team on Telegram at @csrega using the Open Telegram button below.',
    '',
    accountContext.summaryText,
  ].join('\n');
}

function shouldOfferTelegramCard(userMessage: string, aiReply: string, hasAttentionAlert: boolean): boolean {
  const combined = `${userMessage}\n${aiReply}`.toLowerCase();
  if (combined.includes('@csrega') || combined.includes('t.me/csrega')) return true;
  if (
    /\b(customer\s*service|online\s*service|live\s*chat|live\s*agent|human|agent|telegram|support\s*team|admin|baat\s*karni|call|locked|blocked)\b/i.test(
      userMessage
    )
  ) {
    return true;
  }
  if (hasAttentionAlert && /\b(deposit|withdraw|stuck|fasa|pending|fail|reject|lock)\b/i.test(userMessage)) {
    return true;
  }
  return false;
}

export interface AiSupportRouterDeps {
  getOptionalAuthPhone: (req: Request) => Promise<string | null>;
  rateLimit: (bucket: string, maxRequests: number, windowMs: number) => RequestHandler;
}

export function createAiSupportRouter(deps: AiSupportRouterDeps) {
  const router = express.Router();

  router.post(
    '/',
    deps.rateLimit('ai-support-chat', 20, 60_000),
    async (req, res) => {
      try {
        if (!verifySameOriginOrCustomHeader(req)) {
          res.status(403).json({ error: 'Invalid request origin' });
          return;
        }

        const ai = getAiClient();
        if (!ai) {
          res.status(503).json({
            error:
              '24/7 AI Assistant is temporarily offline. Please contact live support on Telegram @csrega.',
          });
          return;
        }

        const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
          string,
          unknown
        >;
        const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
        const languageHint = body.language === 'en' ? 'en' : 'hinglish';

        // Validate optional uploaded screenshot
        let imagePart: Part | null = null;
        if (body.image && typeof body.image === 'object') {
          const imgObj = body.image as Record<string, unknown>;
          const mimeType = typeof imgObj.mimeType === 'string' ? imgObj.mimeType.trim().toLowerCase() : '';
          const rawBase64 = typeof imgObj.base64 === 'string' ? imgObj.base64.trim() : '';

          if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
            res.status(400).json({ error: 'Only JPG, PNG, or WEBP screenshots are supported.' });
            return;
          }

          const cleanBase64 = rawBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
          if (!cleanBase64 || !/^[A-Za-z0-9+/=\s]+$/.test(cleanBase64)) {
            res.status(400).json({ error: 'Invalid screenshot encoding.' });
            return;
          }

          const decoded = Buffer.from(cleanBase64, 'base64');
          if (decoded.length === 0 || decoded.length > MAX_IMAGE_BYTES) {
            res.status(413).json({ error: 'Screenshot must be smaller than 4MB.' });
            return;
          }

          if (!validateImageMagicBytes(decoded, mimeType)) {
            res.status(400).json({ error: 'Uploaded screenshot file format is invalid.' });
            return;
          }

          imagePart = {
            inlineData: {
              mimeType,
              data: decoded.toString('base64'),
            },
          };
        }

        if (!rawMessage && !imagePart) {
          res.status(400).json({ error: 'Please type a message or attach a screenshot.' });
          return;
        }

        const userMessage = rawMessage.slice(0, MAX_MESSAGE_CHARS);

        // Sanitize recent conversation history
        const historyContents: Content[] = [];
        if (Array.isArray(body.history)) {
          const trimmedHistory = body.history.slice(-MAX_HISTORY_TURNS);
          for (const item of trimmedHistory) {
            if (!item || typeof item !== 'object') continue;
            const entry = item as Record<string, unknown>;
            const role = entry.role === 'model' ? 'model' : entry.role === 'user' ? 'user' : null;
            const text =
              typeof entry.text === 'string'
                ? entry.text.trim().slice(0, MAX_HISTORY_TEXT_CHARS)
                : '';
            if (!role || !text) continue;
            historyContents.push({
              role,
              parts: [{ text }],
            });
          }
        }

        // Load strictly read-only account snapshot for the authenticated caller ONLY
        const authPhone = await deps.getOptionalAuthPhone(req);
        const accountContext = await loadReadOnlyOwnAccountContext(authPhone);
        const systemInstruction = buildSystemInstruction(accountContext, languageHint);

        const currentUserParts: Part[] = [];
        if (imagePart) {
          currentUserParts.push(imagePart);
        }
        currentUserParts.push({
          text:
            userMessage ||
            'Please inspect this screenshot carefully, check my account/orders if relevant, and tell me step-by-step what I should do.',
        });

        const contents: Content[] = [
          ...historyContents,
          {
            role: 'user',
            parts: currentUserParts,
          },
        ];

        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        });

        const replyText = (response.text || '').trim();
        if (!replyText) {
          res.status(502).json({
            error:
              'Unable to generate a response right now. Please try again or contact Telegram @csrega.',
          });
          return;
        }

        const showTelegramCard = shouldOfferTelegramCard(
          userMessage,
          replyText,
          accountContext.hasAttentionAlert
        );

        res.json({
          reply: replyText,
          showTelegramCard,
          accountUid: accountContext.uid,
        });
      } catch (err) {
        console.error('[AI Support] Chat error:', err);
        res.status(502).json({
          error:
            'AI Assistant is temporarily busy. Please try again in a moment or message Telegram @csrega.',
        });
      }
    }
  );

  return router;
}
