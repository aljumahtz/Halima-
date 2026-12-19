import React, { useState } from 'react';
import { dbService } from '../services/db';
import { User } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (userData: User) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const user = await dbService.signInWithGoogle();
      onSuccess(user);
      onClose();
    } catch (err: any) {
      const msg = err?.message || 'Sign-in was cancelled or failed. Please try again.';
      setError(msg.includes('popup-closed-by-user') ? 'Sign-in window closed before completing.' : msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity duration-300"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden animate-slide-up border border-slate-100">
        <div className="h-2 bg-gradient-to-r from-[#001633] via-[#00559c] to-[#00c6ff] w-full" />

        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all"
          aria-label="Close sign in"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="p-8 sm:p-10 text-center">
          <div className="flex flex-col items-center mb-8">
            <img
              src="/pwa-192x192.png"
              alt="Aljumahtz"
              className="w-16 h-16 rounded-2xl shadow-xl mb-4 object-cover"
            />
            <span className="text-3xl font-black text-slate-900 lowercase tracking-tighter">aljumahtz</span>
            <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mt-1">
              Mobiles Hub Tanzania
            </p>
          </div>

          <p className="text-sm text-slate-600 font-medium leading-relaxed mb-8">
            Sign in with your Google account to save your delivery details, track orders from Kariakoo, post verified product reviews, and complete checkout securely.
          </p>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 text-xs font-bold rounded-2xl text-left">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full bg-white border-2 border-slate-200 hover:border-[#00559c] text-slate-900 py-4 px-6 rounded-2xl font-black text-sm shadow-sm hover:shadow-lg transition-all active:scale-[0.98] disabled:opacity-60 flex items-center justify-center space-x-3"
          >
            {isLoading ? (
              <>
                <svg className="animate-spin h-5 w-5 text-[#00559c]" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                <span>Connecting to Google...</span>
              </>
            ) : (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.49 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.82z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.73-4.96H1.28v3.1A12 12 0 0 0 12 24z"/>
                  <path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l3.99-3.1z"/>
                  <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l3.99 3.1c.95-2.85 3.6-4.96 6.73-4.96z"/>
                </svg>
                <span>Continue with Google</span>
              </>
            )}
          </button>

          <p className="mt-8 text-[10px] font-black uppercase tracking-widest text-slate-400">
            Powered by Firebase Auth & Firestore
          </p>
        </div>
      </div>
    </div>
  );
};
