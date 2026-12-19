
import React, { useState, useEffect } from 'react';
import { AppNotification } from '../types';
import { notificationService } from '../services/notificationService';

export const NotificationToast: React.FC = () => {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    const unsubscribe = notificationService.subscribe((n) => {
      setNotifications(prev => [n, ...prev]);
      
      // Auto-dismiss after 8s for payment alerts, 5s otherwise
      const ttl = n.title.toLowerCase().includes('payment') ? 8000 : 5000;
      setTimeout(() => {
        setNotifications(prev => prev.filter(item => item.id !== n.id));
      }, ttl);
    });
    return unsubscribe;
  }, []);

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  return (
    <div className="fixed top-20 right-4 sm:right-6 z-[250] flex flex-col space-y-3 w-[calc(100%-2rem)] max-w-sm pointer-events-none">
      {notifications.map((n) => (
        <div
          key={n.id}
          className="pointer-events-auto animate-slide-up"
        >
          <div className="relative overflow-hidden bg-white border border-slate-100 rounded-[2rem] shadow-2xl p-5 flex items-start space-x-3.5 transition-all hover:scale-[1.01] cursor-pointer"
               onClick={() => removeNotification(n.id)}>

            {/* Color Accent */}
            <div className={`absolute left-0 top-0 bottom-0 w-2 ${
              n.type === 'success' ? 'bg-green-500' :
              n.type === 'warning' ? 'bg-amber-500' :
              n.type === 'promotion' ? 'bg-indigo-700' : 'bg-blue-500'
            }`} />

            <div className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center text-xl ${
              n.type === 'success' ? 'bg-green-50 text-green-600' :
              n.type === 'warning' ? 'bg-amber-50 text-amber-600' :
              n.type === 'promotion' ? 'bg-indigo-50 text-indigo-700' : 'bg-blue-50 text-blue-600'
            }`}>
              {n.type === 'success' ? '✨' : n.type === 'warning' ? '⚠️' : n.type === 'promotion' ? '🔥' : '📲'}
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-black text-slate-900 leading-none mb-1 truncate">{n.title}</h4>
              <p className="text-xs font-medium text-slate-500 leading-relaxed">{n.message}</p>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeNotification(n.id);
              }}
              aria-label="Dismiss notification"
              className="text-slate-300 hover:text-slate-500"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
