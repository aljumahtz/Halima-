
import React from 'react';
import { User, Category, Language } from '../types';
import { Icons, TRANSLATIONS } from '../constants';

interface NavigationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onAuthToggle: () => void;
  onCategorySelect: (category: string) => void;
  onTrackDelivery: () => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
}

export const NavigationPanel: React.FC<NavigationPanelProps> = ({ 
  isOpen, 
  onClose, 
  user, 
  onAuthToggle,
  onCategorySelect,
  onTrackDelivery,
  language,
  onLanguageChange
}) => {
  if (!isOpen) return null;
  const t = TRANSLATIONS[language];

  return (
    <div className="fixed inset-0 z-[150] overflow-hidden">
      <div 
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" 
        onClick={onClose} 
      />
      
      <div className="fixed inset-y-0 left-0 max-w-xs w-full bg-white shadow-2xl flex flex-col transform transition-transform duration-500 ease-out animate-slide-up">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="bg-indigo-700 p-2 rounded-xl text-white">
              <Icons.Bot />
            </div>
            <span className="text-xl font-black lowercase tracking-tighter">aljumahtz</span>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-all">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Language Switcher for Mobile */}
          <div className="p-6 border-b border-slate-50">
             <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">{language === 'en' ? 'Select Language' : 'Chagua Lugha'}</h4>
             <div className="flex space-x-2">
                <button 
                  onClick={() => onLanguageChange('en')}
                  className={`flex-1 py-3 rounded-2xl text-xs font-black transition-all ${language === 'en' ? 'bg-indigo-700 text-white shadow-lg' : 'bg-slate-50 text-slate-500 border border-slate-100'}`}
                >
                  English
                </button>
                <button 
                  onClick={() => onLanguageChange('sw')}
                  className={`flex-1 py-3 rounded-2xl text-xs font-black transition-all ${language === 'sw' ? 'bg-indigo-700 text-white shadow-lg' : 'bg-slate-50 text-slate-500 border border-slate-100'}`}
                >
                  Kiswahili
                </button>
             </div>
          </div>

          <div className="p-6">
            {!user ? (
              <button 
                onClick={onAuthToggle}
                className="w-full bg-indigo-50 text-indigo-700 p-6 rounded-3xl text-left hover:bg-indigo-100 transition-all group"
              >
                <p className="text-xs font-black uppercase tracking-widest text-indigo-400 mb-1">{language === 'en' ? 'Welcome' : 'Karibu Sana'}</p>
                <p className="text-lg font-black leading-tight">{language === 'en' ? 'Join Aljumahtz Hub' : 'Jiunge na Aljumahtz'}</p>
                <span className="inline-block mt-3 text-[10px] font-black uppercase tracking-widest group-hover:translate-x-1 transition-transform">{language === 'en' ? 'Get Started' : 'Anza Sasa'} →</span>
              </button>
            ) : (
              <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                <div className="flex items-center space-x-4 mb-4">
                  <div className="w-12 h-12 bg-indigo-700 text-white rounded-2xl flex items-center justify-center text-xl font-black shadow-lg">
                    {user.name.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-black text-slate-900">{user.name}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Premium Member</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <nav className="px-3 pb-8">
            <div className="mb-8">
              <h4 className="px-3 text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">{t.categories}</h4>
              <div className="space-y-1">
                {[t.all, ...Object.values(Category)].map((cat) => (
                  <button 
                    key={cat}
                    onClick={() => { onCategorySelect(cat === t.all ? 'All' : cat); onClose(); }}
                    className="w-full text-left px-3 py-3 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 hover:text-indigo-700 transition-all flex items-center space-x-3 group"
                  >
                    <span className="opacity-0 group-hover:opacity-100 transition-opacity">→</span>
                    <span>{cat}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h4 className="px-3 text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">{t.support}</h4>
              <div className="space-y-1">
                <SidebarLink icon="📍" label={t.trackOrder} onClick={onTrackDelivery} />
                <SidebarLink icon="🛡️" label={language === 'sw' ? 'Hali ya Garanti' : 'Warranty Status'} />
              </div>
            </div>
          </nav>
        </div>
      </div>
    </div>
  );
};

const SidebarLink: React.FC<{ icon: string, label: string, onClick?: () => void }> = ({ icon, label, onClick }) => (
  <button 
    onClick={onClick}
    className="w-full text-left px-3 py-3 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all flex items-center space-x-4"
  >
    <span className="text-base">{icon}</span>
    <span>{label}</span>
  </button>
);
