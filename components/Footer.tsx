
import React from 'react';
import { Category, Language } from '../types';
import { Icons, TRANSLATIONS } from '../constants';

export const Footer: React.FC<{ storeName?: string, language: Language }> = ({ storeName = 'aljumahtz', language }) => {
  const t = TRANSLATIONS[language];
  return (
    <footer className="bg-slate-950 text-white pt-24 pb-12 border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-16 mb-20">
          {/* Brand */}
          <div className="space-y-8">
            <div className="flex items-center space-x-3">
              <img
                src="/pwa-192x192.png"
                alt="Aljumahtz"
                className="w-12 h-12 rounded-2xl shadow-lg object-cover border border-white/10"
              />
              <span className="text-3xl font-black lowercase tracking-tighter">
                {storeName}
              </span>
            </div>
            <p className="text-slate-400 text-sm leading-relaxed font-medium">
              {t.footerDesc} From Kariakoo Hub to every corner of Tanzania.
            </p>
            <div className="flex space-x-5">
              {['📘', '📺', '💬', '✉️'].map((icon, idx) => (
                <button key={idx} className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center hover:bg-indigo-600 transition-all border border-white/5">
                  <span className="text-xl">{icon}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Categories */}
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-400 mb-8">{t.categories}</h4>
            <ul className="space-y-5">
              {Object.values(Category).map((cat) => (
                <li key={cat}>
                  <a href="#" className="text-slate-400 hover:text-white transition-colors text-sm font-bold">{cat}</a>
                </li>
              ))}
              <li><a href="#" className="text-indigo-400 hover:text-indigo-300 transition-colors text-sm font-black">Flash Sales 🔥</a></li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-400 mb-8">{t.support}</h4>
            <ul className="space-y-5 text-slate-400 text-sm font-bold">
              <li><a href="#" className="hover:text-white transition-colors">{t.trackOrder}</a></li>
              <li><a href="#" className="hover:text-white transition-colors">{language === 'sw' ? 'Masharti ya Usafirishaji' : 'Shipping Terms'}</a></li>
              <li><a href="#" className="hover:text-white transition-colors">{language === 'sw' ? 'Kuhusu Garanti' : 'Warranty Info'}</a></li>
              <li><a href="#" className="hover:text-white transition-colors">Kariakoo Pickup</a></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-indigo-400 mb-8">{language === 'sw' ? 'Wasiliana Nasi' : 'Contact Us'}</h4>
            <div className="space-y-6">
              <div className="flex items-start space-x-4">
                <span className="text-indigo-400 text-lg">📍</span>
                <p className="text-slate-400 text-sm font-bold leading-relaxed">
                  Msimbazi St, Kariakoo<br />
                  Dar es Salaam, Tanzania
                </p>
              </div>
              <div className="flex items-center space-x-4">
                <span className="text-indigo-400 text-lg">💬</span>
                <a href="#" className="text-slate-400 text-sm font-bold hover:text-white">+255 615 194 859</a>
              </div>
            </div>
          </div>
        </div>

        {/* Localized Payments */}
        <div className="pt-12 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex flex-wrap justify-center gap-8 opacity-40 grayscale hover:grayscale-0 hover:opacity-100 transition-all duration-500">
            {['M-PESA', 'MIXX BY YAS', 'AIRTEL MONEY', 'HALOPESA', 'AZAMPESA', 'LIPA NAMBA', 'CRDB / NMB', 'VISA', 'MASTERCARD'].map(p => (
              <span key={p} className="text-[10px] font-black uppercase tracking-[0.18em]">{p}</span>
            ))}
          </div>
          <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.3em]">
            © 2024 {storeName} Mobiles Store
          </p>
        </div>
      </div>
    </footer>
  );
};
