
import React from 'react';
import { CartItem, Language } from '../types';
import { TRANSLATIONS } from '../constants';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onRemove: (id: string) => void;
  onUpdateQuantity: (id: string, delta: number) => void;
  onProceedToCheckout: () => void;
  language: Language;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ 
  isOpen, 
  onClose, 
  items, 
  onRemove, 
  onUpdateQuantity, 
  onProceedToCheckout,
  language 
}) => {
  const t = TRANSLATIONS[language];
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const formatCurrency = (val: number) => 
    new Intl.NumberFormat(language === 'sw' ? 'en-TZ' : 'en-US', { 
      style: 'currency', 
      currency: 'TZS', 
      maximumFractionDigits: 0 
    }).format(val);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[180] overflow-hidden">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className="fixed inset-y-0 right-0 max-w-full flex">
        <div className="w-screen max-w-md transform transition ease-in-out duration-500 bg-white shadow-2xl flex flex-col rounded-l-[3rem]">
          <div className="flex-1 py-8 overflow-y-auto px-6 sm:px-8">
            <div className="flex items-start justify-between border-b border-slate-100 pb-6">
              <div>
                <h2 className="text-2xl font-black text-slate-900">{language === 'sw' ? 'Kikapu Chako' : 'Your Shopping Bag'}</h2>
                <p className="text-[10px] font-black text-indigo-600 uppercase tracking-widest mt-1">
                  {items.length} {language === 'sw' ? 'Bidhaa' : 'Items Added'}
                </p>
              </div>
              <button onClick={onClose} className="p-3 bg-slate-50 text-slate-400 hover:text-slate-600 rounded-2xl transition-all">
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="mt-8">
              {items.length === 0 ? (
                <div className="text-center py-20 flex flex-col items-center">
                  <div className="bg-slate-50 w-24 h-24 rounded-[2.5rem] flex items-center justify-center mb-6">
                    <span className="text-4xl">🛍️</span>
                  </div>
                  <p className="text-slate-500 font-black uppercase tracking-widest text-[10px]">Empty Bag.</p>
                  <button onClick={onClose} className="mt-4 text-indigo-700 font-black text-sm hover:underline">{t.backToShop}</button>
                </div>
              ) : (
                <ul className="space-y-6">
                  {items.map((item) => (
                    <li key={item.id} className="flex bg-slate-50/50 p-4 rounded-3xl border border-slate-100 group">
                      <div className="flex-shrink-0 w-24 h-24 rounded-2xl overflow-hidden border border-white">
                        <img src={item.image} alt={item.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                      </div>
                      <div className="ml-5 flex-1 flex flex-col">
                        <div className="flex justify-between items-start">
                          <h3 className="text-sm font-black text-slate-900">{item.name}</h3>
                          <button onClick={() => onRemove(item.id)} className="text-slate-300 hover:text-red-500 transition-colors">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                          </button>
                        </div>
                        <p className="text-sm font-black text-indigo-600 mt-1">{formatCurrency(item.price)}</p>
                        
                        <div className="flex-1 flex items-end justify-between mt-4">
                          <div className="flex items-center space-x-3 bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
                            <button onClick={() => onUpdateQuantity(item.id, -1)} className="w-6 h-6 flex items-center justify-center hover:bg-slate-50 rounded-lg text-slate-500 font-bold">-</button>
                            <span className="font-black text-xs min-w-[20px] text-center">{item.quantity}</span>
                            <button onClick={() => onUpdateQuantity(item.id, 1)} className="w-6 h-6 flex items-center justify-center hover:bg-slate-50 rounded-lg text-slate-500 font-bold">+</button>
                          </div>
                          <span className="text-xs font-black text-slate-900">{formatCurrency(item.price * item.quantity)}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 p-8 bg-slate-50/30 rounded-t-[3rem]">
            <div className="flex justify-between text-xl font-black text-slate-900 mb-6">
              <p>{t.total}</p>
              <p className="text-indigo-700">{formatCurrency(subtotal)}</p>
            </div>
            <button
              onClick={onProceedToCheckout}
              disabled={items.length === 0}
              className="w-full bg-slate-900 text-white py-5 rounded-[2rem] font-black uppercase text-xs tracking-widest shadow-2xl hover:bg-indigo-700 disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
            >
              {t.checkout}
            </button>
            <p className="mt-6 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">
              {language === 'sw' ? 'Usafirishaji Bure Dar es Salaam' : 'Free Delivery in Dar es Salaam'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
