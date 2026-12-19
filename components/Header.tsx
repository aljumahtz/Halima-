
import React from 'react';
import { User, Language } from '../types';
import { Icons, TRANSLATIONS } from '../constants';

interface HeaderProps {
  cartCount: number;
  wishlistCount: number;
  onCartToggle: () => void;
  onSearch: (term: string) => void;
  onAuthToggle: () => void;
  onProfileToggle: () => void;
  onAdminToggle: () => void;
  onMenuToggle: () => void;
  user: User | null;
  onLogout: () => void;
  language: Language;
  onLanguageChange: (lang: Language) => void;
}

export const Header: React.FC<HeaderProps> = ({ 
  cartCount, 
  wishlistCount, 
  onCartToggle, 
  onSearch, 
  onAuthToggle, 
  onProfileToggle,
  onAdminToggle,
  onMenuToggle,
  user, 
  onLogout,
  language,
  onLanguageChange
}) => {
  const isAdmin = Boolean(user?.isAdmin);
  const t = TRANSLATIONS[language];

  return (
    <header className="sticky top-0 z-[140] glass border-b border-slate-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          {/* Brand & Menu */}
          <div className="flex items-center space-x-4">
            <button 
              onClick={onMenuToggle}
              className="p-2.5 text-slate-500 hover:text-indigo-700 hover:bg-slate-50 rounded-2xl transition-all"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16m-7 6h7" />
              </svg>
            </button>
            
            <div className="flex items-center space-x-3">
              <img
                src="/pwa-192x192.png"
                alt="Aljumahtz"
                className="w-11 h-11 rounded-2xl shadow-lg shadow-sky-900/20 object-cover border border-white/20"
              />
              <div className="flex flex-col">
                <span className="text-xl font-black bg-gradient-to-r from-indigo-800 to-indigo-600 bg-clip-text text-transparent leading-none lowercase tracking-tighter">
                  aljumahtz
                </span>
                <span className="text-[9px] uppercase tracking-[0.2em] font-black text-slate-400 mt-1">{t.storeSub}</span>
              </div>
            </div>
          </div>

          {/* Search Bar - Desktop */}
          <div className="hidden md:flex flex-1 max-w-lg mx-12 items-center">
            <div className="relative w-full group">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400 group-focus-within:text-indigo-600 transition-colors">
                <Icons.Search />
              </div>
              <input
                type="text"
                placeholder={t.searchPlaceholder}
                className="block w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-[1.25rem] text-sm font-bold placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white focus:border-transparent transition-all shadow-inner"
                onChange={(e) => onSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Utility Nav */}
          <div className="flex items-center space-x-3">
            {/* Language Switcher */}
            <div className="hidden sm:flex bg-slate-100/50 p-1.5 rounded-2xl border border-slate-100 mr-2">
              <button 
                onClick={() => onLanguageChange('en')}
                className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${language === 'en' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                EN
              </button>
              <button 
                onClick={() => onLanguageChange('sw')}
                className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest transition-all ${language === 'sw' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                SW
              </button>
            </div>

            {user ? (
              <div className="flex items-center group relative">
                <button className="flex items-center space-x-2 bg-slate-50 px-3 py-2 rounded-2xl hover:bg-slate-100 transition-all border border-slate-100">
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center text-[10px] font-black ${isAdmin ? 'bg-amber-500 text-white' : 'bg-indigo-700 text-white'}`}>
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-xs font-black text-slate-900 hidden lg:inline max-w-[80px] truncate">{user.name}</span>
                </button>
                {/* Dropdown Menu */}
                <div className="absolute top-full right-0 mt-3 w-56 bg-white rounded-[2rem] shadow-2xl border border-slate-100 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all transform origin-top-right scale-90 group-hover:scale-100 p-3 overflow-hidden">
                   {isAdmin && (
                     <button 
                        onClick={onAdminToggle}
                        className="w-full text-left px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-amber-600 hover:bg-amber-50 rounded-2xl transition-colors flex items-center space-x-3"
                      >
                        <span className="text-lg">⚙️</span>
                        <span>Admin Console</span>
                      </button>
                   )}
                   <button 
                    onClick={onProfileToggle}
                    className="w-full text-left px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-slate-700 hover:bg-slate-50 rounded-2xl transition-colors flex items-center space-x-3"
                   >
                     <Icons.User />
                     <span>My Profile</span>
                   </button>
                   <div className="h-px bg-slate-100 my-2 mx-3" />
                   <button 
                    onClick={onLogout}
                    className="w-full text-left px-5 py-3.5 text-[10px] font-black uppercase tracking-widest text-red-500 hover:bg-red-50 rounded-2xl transition-colors flex items-center space-x-3"
                   >
                     <span className="text-lg">🚪</span>
                     <span>Logout</span>
                   </button>
                </div>
              </div>
            ) : (
              <button 
                onClick={onAuthToggle}
                className="bg-indigo-700 text-white px-6 py-2.5 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-800 transition-all active:scale-95 shadow-lg shadow-indigo-100"
              >
                {t.joinStore}
              </button>
            )}

            <button 
              onClick={onCartToggle}
              className="relative p-3 bg-slate-50 text-slate-600 hover:text-indigo-700 rounded-2xl transition-all border border-slate-100"
            >
              <Icons.Cart />
              {cartCount > 0 && (
                <span className="absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-[10px] font-black leading-none text-white transform translate-x-1/4 -translate-y-1/4 bg-red-500 rounded-lg shadow-lg">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
