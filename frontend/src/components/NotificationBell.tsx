'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  BellRing,
  CalendarX,
  CheckCircle2,
  ClipboardList,
  X,
  XCircle,
} from 'lucide-react';
import { api, AppNotification } from '../services/api';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from './ui';

function formatRelativeTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    if (isNaN(diffMs) || diffMs < 0) return "à l'instant";
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 60) return "à l'instant";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `il y a ${diffMin} min`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `il y a ${diffHours} h`;
    const diffDays = Math.floor(diffHours / 24);
    return `il y a ${diffDays} j`;
  } catch {
    return '';
  }
}

function getNotificationIcon(type: AppNotification['type']) {
  switch (type) {
    case 'absence_recorded':
      return <CalendarX className="h-4 w-4 text-rose-500" />;
    case 'justification_validated':
      return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
    case 'justification_rejected':
      return <XCircle className="h-4 w-4 text-rose-500" />;
    case 'justification_submitted':
      return <ClipboardList className="h-4 w-4 text-amber-500" />;
    default:
      return <Bell className="h-4 w-4 text-brand-500" />;
  }
}

export default function NotificationBell() {
  const router = useRouter();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [open, setOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await api.getNotifications(20);
      if (res && res.success) {
        setItems(res.notifications || []);
        setUnreadCount(res.unread_count ?? 0);
      }
    } catch {
      // Swallow fetch errors silently
    }
  };

  useEffect(() => {
    fetchNotifications();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchNotifications();
      }
    }, 30000);

    const handleFocus = () => {
      fetchNotifications();
    };

    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [open]);

  const handleItemClick = (item: AppNotification) => {
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((n) =>
          n.notification_id === item.notification_id ? { ...n, is_read: true } : n
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      api.markNotificationRead(item.notification_id).catch(() => {});
    }
    setOpen(false);
    if (item.link) {
      router.push(item.link);
    }
  };

  const handleMarkAllRead = () => {
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    api.markAllNotificationsRead().catch(() => {});
  };

  return (
    <div ref={containerRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Notifications"
        aria-expanded={open}
        aria-controls="notifications-panel"
        title="Notifications"
        onClick={() => setOpen((prev) => !prev)}
        className={`relative shrink-0 rounded-full transition-colors ${
          open
            ? 'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300'
            : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <Card
          id="notifications-panel"
          role="dialog"
          aria-labelledby="notifications-title"
          className="absolute right-0 top-full z-[60] mt-3 w-[min(22rem,calc(100vw-2rem))] overflow-hidden border-slate-200 bg-white p-0 shadow-xl shadow-slate-900/10 ring-slate-200/80 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30 dark:ring-slate-700"
        >
          <CardHeader className="flex grid-cols-none flex-col gap-2 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle id="notifications-title">Notifications</CardTitle>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Attendance and justification updates
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant="secondary" className="rounded-full px-2 text-[11px]">
                  {unreadCount} new
                </Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close notifications"
                  onClick={() => setOpen(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs font-medium text-brand-600 hover:text-brand-700 hover:underline dark:text-brand-400"
              >
                Tout marquer comme lu
              </button>
            </div>
          </CardHeader>

          {items.length === 0 ? (
            <CardContent className="px-5 py-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
                <Bell className="h-6 w-6" />
              </div>
              <p className="mt-4 text-sm font-semibold">You're all caught up</p>
              <p className="mx-auto mt-1.5 max-w-xs text-xs leading-5 text-slate-500 dark:text-slate-400">
                New attendance records and justification updates will show up here.
              </p>
            </CardContent>
          ) : (
            <div className="max-h-96 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {items.map((item) => (
                <button
                  key={item.notification_id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                    !item.is_read ? 'bg-slate-50/70 dark:bg-slate-800/30' : ''
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {getNotificationIcon(item.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`truncate text-xs ${
                          !item.is_read
                            ? 'font-semibold text-slate-900 dark:text-white'
                            : 'font-medium text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {item.title}
                      </p>
                      <span className="shrink-0 text-[10px] text-slate-400">
                        {formatRelativeTime(item.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                      {item.message}
                    </p>
                  </div>
                  {!item.is_read && (
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600"
                      aria-label="Unread"
                    />
                  )}
                </button>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

export { NotificationBell };
