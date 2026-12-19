import React, { useState, useEffect } from 'react';
import { OrderTracking, Language } from '../types';
import { dbService } from '../services/db';
import { TRANSLATIONS } from '../constants';

interface OrderTrackerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialOrderId?: string;
  language: Language;
}

export const OrderTrackerModal: React.FC<OrderTrackerModalProps> = ({
  isOpen,
  onClose,
  initialOrderId = '',
  language,
}) => {
  const t = TRANSLATIONS[language];
  const [orderId, setOrderId] = useState(initialOrderId);
  const [foundOrder, setFoundOrder] = useState<OrderTracking | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && initialOrderId) {
      setOrderId(initialOrderId);
      handleTrack(initialOrderId);
    }
  }, [initialOrderId, isOpen]);

  const handleTrack = async (idToSearch?: string) => {
    const searchId = (idToSearch || orderId).trim().toUpperCase();
    if (!searchId) return;

    setIsLoading(true);
    setError(null);
    setFoundOrder(null);

    try {
      const tracking = await dbService.trackOrderById(searchId);
      if (tracking) {
        setFoundOrder(tracking);
      } else {
        setError(
          language === 'sw'
            ? 'Namba hii ya oda haikupatikana kwenye mfumo.'
            : 'Order ID not found in our Kariakoo Hub database.'
        );
      }
    } catch {
      setError('Unable to reach database. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  const statuses = [
    { key: 'pending', label: language === 'sw' ? 'Tumepokea' : 'Order Placed', icon: '📝', desc: language === 'sw' ? 'Tumeshapokea oda yako' : 'Order logged in Kariakoo Hub.' },
    { key: 'paid', label: language === 'sw' ? 'Tumelipwa' : 'Payment Verified', icon: '💰', desc: language === 'sw' ? 'Malipo yamethibitishwa' : 'Payment confirmed & packing.' },
    { key: 'shipped', label: language === 'sw' ? 'Njia Ya Safari' : 'In Transit', icon: '🚚', desc: language === 'sw' ? 'Mzigo upo njiani' : 'Dispatched with courier.' },
    { key: 'delivered', label: language === 'sw' ? 'Umefika' : 'Delivered', icon: '🏠', desc: language === 'sw' ? 'Tayari ushakufikia' : 'Handed over to recipient.' },
  ];

  const currentStatusIdx = foundOrder ? statuses.findIndex((s) => s.key === foundOrder.status) : -1;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-md" onClick={onClose} />

      <div className="relative w-full max-w-2xl bg-white rounded-[3rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-slide-up border border-slate-100">
        <div className="p-8 border-b border-slate-50 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-black text-slate-900">{t.trackOrder}</h2>
            <p className="text-[10px] font-black text-[#00559c] uppercase tracking-widest mt-1">
              Live Firestore Logistics
            </p>
          </div>
          <button onClick={onClose} className="p-3 bg-slate-50 text-slate-400 hover:text-slate-600 rounded-2xl transition-all">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-8 md:p-10">
          <div className="mb-10">
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">
              {t.orderId}
            </label>
            <div className="flex space-x-3">
              <input
                type="text"
                placeholder="e.g. ORD-8A2F9"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && handleTrack()}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-6 py-4 text-sm font-black focus:ring-2 focus:ring-[#00559c] focus:outline-none"
              />
              <button
                onClick={() => handleTrack()}
                disabled={isLoading || !orderId.trim()}
                className="bg-[#003d7a] text-white px-8 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-[#00559c] disabled:opacity-50 transition-all shadow-xl"
              >
                {isLoading ? 'Searching...' : 'Track'}
              </button>
            </div>
            {error && <p className="mt-4 text-red-500 text-xs font-bold ml-1">⚠️ {error}</p>}
          </div>

          {foundOrder ? (
            <div className="space-y-10 animate-slide-up">
              <div className="relative">
                <div className="absolute left-6 top-2 bottom-2 w-0.5 bg-slate-100" />
                <div className="space-y-8">
                  {statuses.map((s, idx) => {
                    const isCompleted = idx <= currentStatusIdx;
                    const isCurrent = idx === currentStatusIdx;
                    return (
                      <div key={s.key} className="relative pl-16">
                        <div
                          className={`absolute left-0 w-12 h-12 rounded-2xl flex items-center justify-center text-xl transition-all z-10 ${
                            isCompleted ? 'bg-[#003d7a] text-white shadow-lg' : 'bg-slate-50 text-slate-300'
                          }`}
                        >
                          {s.icon}
                        </div>
                        <div>
                          <h4 className={`text-sm font-black uppercase tracking-widest ${isCompleted ? 'text-slate-900' : 'text-slate-300'}`}>
                            {s.label}
                          </h4>
                          <p className={`text-xs mt-1 font-medium ${isCompleted ? 'text-slate-500' : 'text-slate-300'}`}>
                            {s.desc}
                          </p>
                        </div>
                        {isCurrent && (
                          <span className="absolute right-0 top-1/2 -translate-y-1/2 flex h-3 w-3">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#00559c]" />
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl space-y-4">
                <div className="flex justify-between items-center pb-5 border-b border-white/10">
                  <div>
                    <p className="text-[9px] font-black text-sky-400 uppercase tracking-widest mb-1">Order Code</p>
                    <h5 className="text-xl font-black">#{foundOrder.orderCode}</h5>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Status</p>
                    <p className="text-sm font-black text-sky-400 uppercase">{foundOrder.status}</p>
                  </div>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400 font-bold">Region / Hub</span>
                  <span className="font-black text-sky-100 text-right">{foundOrder.region}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400 font-bold">Payment</span>
                  <span className="font-black text-sky-100">
                    {foundOrder.paymentProviderLabel} ({foundOrder.paymentReference})
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400 font-bold">Items</span>
                  <span className="font-black text-sky-100">{foundOrder.itemCount}</span>
                </div>
                <div className="flex justify-between text-lg font-black pt-4 border-t border-white/10">
                  <span className="text-sky-400">{t.total}</span>
                  <span>
                    {new Intl.NumberFormat('en-TZ', { style: 'currency', currency: 'TZS', maximumFractionDigits: 0 }).format(foundOrder.total)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-16 text-center bg-slate-50/50 rounded-[3rem] border border-dashed border-slate-200">
              <div className="text-5xl mb-4 opacity-30">📡</div>
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest">
                {language === 'sw' ? 'Ingiza namba ya oda hapo juu' : 'Enter your Order ID to track delivery'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
