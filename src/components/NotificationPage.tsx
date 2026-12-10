import React, { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { NotificationRecord } from '../shared/financeTypes';
import { api } from '../services/api';
import { EmptyScrollIllustration } from './SharedIcons';

interface NotificationPageProps {
  initialTab?: 'notification' | 'information';
  onBack: () => void;
  setGlobalLoading: (loading: boolean) => void;
  showToast: (msg: string) => void;
}

const MegaphoneBlueIcon: React.FC = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="shrink-0" aria-hidden="true">
    <path
      d="M4 9.5h3.5l8.5-4.5v14l-8.5-4.5H4a1.5 1.5 0 0 1-1.5-1.5v-2A1.5 1.5 0 0 1 4 9.5z"
      fill="#f9593b"
    />
    <path d="M16 7.5l3-1.2v11.4l-3-1.2V7.5z" fill="#ff9472" />
    <path d="M6.8 14.5l1.3 4.2h2.2l-1.2-4.2" fill="#f9593b" />
  </svg>
);

const INFORMATION_CARDS = [
  {
    id: 'info-welcome',
    title: 'Welcome To DMX CLUB!',
    body: "Welcome to DMX CLUB! Greetings, Gamers and Enthusiasts! DMX CLUB is more than just a platform for gaming. We invite you to join us, you'll find a variety of games, promo, bonus, luxury gold awards, Register now and win.",
    time: '2024-04-08 23:45:44',
  },
  {
    id: 'info-phishing',
    title: 'Avoid Scammer And Phising Link',
    body: 'Please be sure to always use our official website for playing the games with the official DMX CLUB link. Please always check our official link to access our website and avoid scammers and phishing links',
    time: '2024-05-25 17:16:52',
  },
  {
    id: 'info-fraud',
    title: 'Beware Of Fraud And Scammer',
    body: 'If your deposit not receive, please send it directly to DMX CLUB Self-service Center wait till already get process, do not send to another person and trust anyone claiming to represent DMX CLUB. Always verify our website authenticity through the official community channels. Your safety and trust is our prority.',
    time: '2024-04-08 23:45:27',
  },
];

export const NotificationPage: React.FC<NotificationPageProps> = ({
  initialTab = 'notification',
  onBack,
  setGlobalLoading,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'notification' | 'information'>(initialTab);
  const [todayNotifications, setTodayNotifications] = useState<NotificationRecord[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const loadNotifications = async () => {
      setGlobalLoading(true);
      try {
        const res = await api.listTodayNotifications();
        if (active) {
          setTodayNotifications(res.notifications || []);
        }
      } catch (err) {
        if (active) {
          showToast(err instanceof Error ? err.message : 'Failed to load notifications');
        }
      } finally {
        if (active) {
          setLoaded(true);
          setGlobalLoading(false);
        }
      }
    };
    loadNotifications();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#faf5f2] overflow-y-auto">
      <div className="w-full max-w-[430px] min-h-dvh bg-[#faf5f2] text-[#1f2433] flex flex-col pb-12">
        {/* Top Header: < | Notification (Exact match to Screenshots 2 & 3) */}
        <header className="sticky top-0 z-30 bg-[#ffffff] h-[48px] px-4 flex items-center justify-center shadow-sm shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="absolute left-3 p-1 text-[#1f2433] hover:text-[#f9593b] active:scale-95 transition-transform focus:outline-none"
          >
            <ChevronLeft className="w-6 h-6 stroke-[2]" />
          </button>
          <h1 className="text-[#1f2433] text-[17px] font-medium tracking-wide">Notification</h1>
        </header>

        {/* Segmented Tabs: Notification | Information */}
        <div className="px-3 pt-3">
          <div className="grid grid-cols-2 rounded-[6px] overflow-hidden bg-[#ffffff] shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab('notification')}
              className={`h-[38px] text-[13.5px] font-medium transition-all focus:outline-none ${
                activeTab === 'notification'
                  ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-inner'
                  : 'bg-[#ffffff] text-[#6d7485]'
              }`}
            >
              Notification
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('information')}
              className={`h-[38px] text-[13.5px] font-medium transition-all focus:outline-none ${
                activeTab === 'information'
                  ? 'bg-gradient-to-r from-[#ff7e52] to-[#f2492d] text-white shadow-inner'
                  : 'bg-[#ffffff] text-[#6d7485]'
              }`}
            >
              Information
            </button>
          </div>
        </div>

        {/* Tab 1: Today's Notifications ONLY -> Empty shows Nothing here */}
        {activeTab === 'notification' && (
          <div className="px-3 pt-3 flex-1 flex flex-col">
            {todayNotifications.length > 0 ? (
              <div className="flex flex-col gap-3">
                {todayNotifications.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-[10px] bg-[#ffffff] p-4 shadow-md border border-[#efe3dc]/60"
                  >
                    <div className="flex items-center gap-2.5">
                      <MegaphoneBlueIcon />
                      <h2 className="text-[#1f2433] text-[14.5px] font-semibold leading-snug">
                        {item.title}
                      </h2>
                    </div>
                    <p className="mt-2.5 text-[#6d7485] text-[12.5px] leading-[1.5]">
                      {item.body}
                    </p>
                    <div className="mt-3 text-[#6d7485] text-[11.5px]">{item.createdAt}</div>
                  </div>
                ))}
                <div className="py-2 text-center text-[#6d7485] text-[13px]">No more</div>
              </div>
            ) : (
              loaded && (
                <div className="pt-4">
                  <EmptyScrollIllustration label="Nothing here" />
                </div>
              )
            )}
          </div>
        )}

        {/* Tab 2: Information (DMX CLUB branding) */}
        {activeTab === 'information' && (
          <div className="px-3 pt-3 flex flex-col gap-3">
            {INFORMATION_CARDS.map((card) => (
              <div
                key={card.id}
                className="rounded-[10px] bg-[#ffffff] p-4 shadow-md border border-[#efe3dc]/50"
              >
                <div className="flex items-center gap-2">
                  <MegaphoneBlueIcon />
                  <h2 className="text-[#1f2433] text-[14.5px] font-semibold leading-snug">
                    {card.title}
                  </h2>
                </div>
                <p className="mt-2.5 text-[#6d7485] text-[12.5px] leading-[1.5]">{card.body}</p>
                <div className="mt-3 text-[#6d7485] text-[11.5px]">{card.time}</div>
              </div>
            ))}
            <div className="py-2 text-center text-[#6d7485] text-[13px]">No more</div>
          </div>
        )}
      </div>
    </div>
  );
};
