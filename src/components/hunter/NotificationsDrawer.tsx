import React, { useState, useEffect } from 'react';
import { 
  X, 
  Bell, 
  Zap, 
  Tag, 
  ShieldCheck, 
  Clock, 
  ArrowRight, 
  Eye, 
  Check, 
  CheckCheck, 
  Sliders, 
  Smartphone, 
  Mail, 
  Send,
  Layers,
  Sparkles,
  Search,
  ExternalLink
} from 'lucide-react';
import { 
  notificationService 
} from '../../services/notificationService.ts';
import { 
  RoomeeNotification, 
  NotificationCategory 
} from '../../types/notifications.ts';
import { NotificationPreferencesModal } from '../notifications/NotificationPreferencesModal.tsx';
import { ChannelPreviewModal } from '../notifications/ChannelPreviewModal.tsx';

interface NotificationsDrawerProps {
  onClose: () => void;
  onOpenProperty?: (propertyId: string) => void;
  onOpenViewing?: (viewingId: string) => void;
  onOpenReservation?: (reservationId: string) => void;
  onOpenChat?: (conversationId: string) => void;
}

const CATEGORY_TABS: { key: 'all' | NotificationCategory; label: string; emoji: string }[] = [
  { key: 'all', label: 'All', emoji: '🔔' },
  { key: 'properties', label: 'Properties', emoji: '🏠' },
  { key: 'viewings', label: 'Viewings', emoji: '⚡' },
  { key: 'reservations', label: 'Reservations', emoji: '✓' },
  { key: 'payments', label: 'Payments', emoji: '💰' },
  { key: 'messages', label: 'Messages', emoji: '✉️' },
  { key: 'account', label: 'Account', emoji: '👤' },
  { key: 'safety', label: 'Safety', emoji: '🛡️' },
];

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({ 
  onClose, 
  onOpenProperty,
  onOpenViewing,
  onOpenReservation,
  onOpenChat
}) => {
  const [notifications, setNotifications] = useState<RoomeeNotification[]>(() =>
    notificationService.getRoomeeNotifications()
  );
  const [activeCategory, setActiveCategory] = useState<'all' | NotificationCategory>('all');
  const [showPreferences, setShowPreferences] = useState(false);
  const [channelPreview, setChannelPreview] = useState<{ notif: RoomeeNotification; channel: 'sms' | 'email' } | null>(null);

  useEffect(() => {
    const unsub = notificationService.subscribe(() => {
      setNotifications(notificationService.getRoomeeNotifications());
    });
    return () => unsub();
  }, []);

  const handleMarkAllRead = () => {
    notificationService.markAllAsRead();
  };

  const handleToggleRead = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    notificationService.toggleRead(id);
  };

  const handleSimulatePush = (notif: RoomeeNotification, e: React.MouseEvent) => {
    e.stopPropagation();
    notificationService.triggerPushNotification(
      `${notif.categoryEmoji} ${notif.categoryLabel}`,
      notif.message,
      notif.category.toUpperCase(),
      notif.actionLabel,
      notif.propertyId,
      notif.categoryEmoji
    );
  };

  const handleInspectChannel = (notif: RoomeeNotification, channel: 'sms' | 'email', e: React.MouseEvent) => {
    e.stopPropagation();
    setChannelPreview({ notif, channel });
  };

  const handleNotificationAction = (notif: RoomeeNotification) => {
    // Mark as read when clicked
    if (!notif.read) {
      notificationService.markAsRead(notif.id);
    }

    if (notif.propertyId && onOpenProperty) {
      onOpenProperty(notif.propertyId);
      onClose();
      return;
    }
    if (notif.viewingId && onOpenViewing) {
      onOpenViewing(notif.viewingId);
      onClose();
      return;
    }
    if (notif.reservationId && onOpenReservation) {
      onOpenReservation(notif.reservationId);
      onClose();
      return;
    }
    if (notif.conversationId && onOpenChat) {
      onOpenChat(notif.conversationId);
      onClose();
      return;
    }
  };

  const filteredNotifs = notifications.filter((item) => {
    if (activeCategory === 'all') return true;
    return item.category === activeCategory;
  });

  const unreadTotal = notifications.filter((n) => !n.read).length;

  return (
    <div className="fixed inset-0 z-50 bg-[#0B1220]/60 backdrop-blur-md flex justify-end animate-fade-in">
      <div className="w-full max-w-md sm:max-w-lg roomee-glass-modal h-full shadow-2xl flex flex-col border-l border-slate-200/60 dark:border-white/15 animate-slide-left">
        
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-white space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-900">
                    Notifications
                  </h3>
                  {unreadTotal > 0 && (
                    <span className="text-[10px] bg-rose-500 text-white font-bold px-2 py-0.2 rounded-full">
                      {unreadTotal} Unread
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Multichannel alerts: In-app • Push • SMS • Email
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Notification Preferences */}
              <button
                onClick={() => setShowPreferences(true)}
                className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer border border-slate-200"
                title="Notification Preferences"
              >
                <Sliders className="w-4 h-4" />
              </button>

              {/* Close Button */}
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Actions Bar: Mark All Read + Reset Demo */}
          <div className="flex items-center justify-between pt-1">
            <button
              onClick={handleMarkAllRead}
              disabled={unreadTotal === 0}
              className={`text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                unreadTotal > 0 ? 'text-blue-600 hover:text-blue-800' : 'text-slate-300 cursor-not-allowed'
              }`}
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </button>

            <button
              onClick={() => notificationService.resetToDefaults()}
              className="text-[11px] text-slate-400 hover:text-slate-700 underline cursor-pointer"
              title="Reset seeded notification examples"
            >
              Reset Examples
            </button>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px] font-bold">
            {CATEGORY_TABS.map((tab) => {
              const isSelected = activeCategory === tab.key;
              const count = tab.key === 'all'
                ? notifications.length
                : notifications.filter((n) => n.category === tab.key).length;
              const unreadInTab = tab.key === 'all'
                ? unreadTotal
                : notifications.filter((n) => n.category === tab.key && !n.read).length;

              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveCategory(tab.key)}
                  className={`px-2.5 py-1 rounded-xl whitespace-nowrap cursor-pointer transition-all flex items-center gap-1 shrink-0 ${
                    isSelected
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <span>{tab.emoji}</span>
                  <span>{tab.label}</span>
                  {unreadInTab > 0 && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Notifications Scroll List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60 divide-y divide-slate-100">
          {filteredNotifs.map((item) => (
            <div
              key={item.id}
              onClick={() => handleNotificationAction(item)}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative ${
                !item.read
                  ? 'bg-white border-blue-200/80 shadow-xs'
                  : 'bg-white/80 border-slate-200 opacity-90 hover:opacity-100'
              }`}
            >
              <div className="flex items-start gap-3">
                
                {/* Category Emoji Badge */}
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-base shadow-2xs ${
                  item.category === 'properties' ? 'bg-blue-50 border border-blue-200'
                  : item.category === 'viewings' ? 'bg-amber-50 border border-amber-200'
                  : item.category === 'reservations' ? 'bg-purple-50 border border-purple-200'
                  : item.category === 'payments' ? 'bg-emerald-50 border border-emerald-200'
                  : item.category === 'messages' ? 'bg-sky-50 border border-sky-200'
                  : item.category === 'safety' ? 'bg-rose-50 border border-rose-200'
                  : 'bg-slate-100 border border-slate-200'
                }`}>
                  {item.categoryEmoji}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 font-mono">
                        {item.categoryLabel}
                      </span>
                      {!item.read && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0">
                      {item.timeAgo}
                    </span>
                  </div>

                  <h4 className="text-xs font-bold text-slate-900 mt-0.5 truncate">
                    {item.title}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-600 leading-relaxed font-normal">
                    {item.message}
                  </p>

                  {/* Multichannel Dispatch Tags (In-app, Push, SMS, Email) */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2.5 pt-2 border-t border-slate-100">
                    <span className="text-[9px] font-bold text-slate-400 font-mono uppercase">
                      Channels:
                    </span>

                    {item.channels.in_app && (
                      <span className="text-[9px] font-bold bg-blue-50 text-blue-700 px-1.5 py-0.2 rounded border border-blue-200 flex items-center gap-0.5">
                        <Bell className="w-2.5 h-2.5" />
                        <span>In-App</span>
                      </span>
                    )}

                    {item.channels.push && (
                      <button
                        onClick={(e) => handleSimulatePush(item, e)}
                        className="text-[9px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-1.5 py-0.2 rounded border border-emerald-200 flex items-center gap-0.5 cursor-pointer transition-colors"
                        title="Simulate push banner"
                      >
                        <Zap className="w-2.5 h-2.5" />
                        <span>Push</span>
                      </button>
                    )}

                    {item.channels.sms && (
                      <button
                        onClick={(e) => handleInspectChannel(item, 'sms', e)}
                        className="text-[9px] font-bold bg-purple-50 text-purple-700 hover:bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200 flex items-center gap-0.5 cursor-pointer transition-colors"
                        title="Inspect SMS-Ready Template"
                      >
                        <Smartphone className="w-2.5 h-2.5" />
                        <span>SMS-Ready</span>
                      </button>
                    )}

                    {item.channels.email && (
                      <button
                        onClick={(e) => handleInspectChannel(item, 'email', e)}
                        className="text-[9px] font-bold bg-sky-50 text-sky-700 hover:bg-sky-100 px-1.5 py-0.2 rounded border border-sky-200 flex items-center gap-0.5 cursor-pointer transition-colors"
                        title="Inspect Email-Ready Template"
                      >
                        <Mail className="w-2.5 h-2.5" />
                        <span>Email-Ready</span>
                      </button>
                    )}

                    {/* Mark Read Toggle Button */}
                    <button
                      onClick={(e) => handleToggleRead(item.id, e)}
                      className={`ml-auto p-1 rounded-md transition-colors cursor-pointer ${
                        item.read ? 'text-slate-300 hover:text-slate-500' : 'text-blue-600 hover:bg-blue-50'
                      }`}
                      title={item.read ? 'Mark unread' : 'Mark read'}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Primary Action Button (e.g. View Property & View Now) */}
                  {item.actionLabel && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-bold uppercase tracking-wider rounded-lg shadow-xs">
                        <span>{item.actionLabel}</span>
                        <ArrowRight className="w-3 h-3 text-emerald-400" />
                      </span>
                      {item.propertyId && (item.actionLabel.toLowerCase().includes('property') || item.actionLabel.toLowerCase().includes('view')) && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-100 text-emerald-900 text-[10px] font-bold uppercase tracking-wider rounded-lg font-mono">
                          <span>View Now</span>
                        </span>
                      )}
                    </div>
                  )}

                </div>
              </div>
            </div>
          ))}

          {filteredNotifs.length === 0 && (
            <div className="p-8 text-center text-slate-400 space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-xs font-medium">No notifications in this category</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-white border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 px-4">
          <span>Real-time on-demand notifications active</span>
          <button
            onClick={() => setShowPreferences(true)}
            className="font-bold text-slate-900 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Sliders className="w-3 h-3" />
            <span>Preferences</span>
          </button>
        </div>

      </div>

      {/* Notification Preferences Modal */}
      {showPreferences && (
        <NotificationPreferencesModal onClose={() => setShowPreferences(false)} />
      )}

      {/* Channel Preview Modal (SMS-Ready & Email-Ready) */}
      {channelPreview && (
        <ChannelPreviewModal
          notification={channelPreview.notif}
          channel={channelPreview.channel}
          onClose={() => setChannelPreview(null)}
        />
      )}

    </div>
  );
};
