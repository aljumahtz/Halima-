
import React, { useState, useRef, useEffect } from 'react';
import { Icons } from '../constants';
import { ChatMessage, Product, Language } from '../types';
import { chatWithAssistant } from '../services/geminiService';

interface ChatAssistantProps {
  products: Product[];
  language: Language;
}

export const ChatAssistant: React.FC<ChatAssistantProps> = ({ products, language }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const initialMsg = language === 'sw' 
      ? "Karibu Aljumahtz! Mimi ni Aljumah, mtaalamu wako. Unatafuta simu mpya au vifaa vya chaji?"
      : "Karibu Aljumahtz! I'm Aljumah, your tech expert. Looking for a new smartphone or some fast charging accessories?";
    
    setMessages([{ role: 'model', content: initialMsg }]);
  }, [language]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMsg = input;
    setInput('');
    const newMessages: ChatMessage[] = [...messages, { role: 'user', content: userMsg }];
    setMessages(newMessages);
    setIsLoading(true);

    try {
      const response = await chatWithAssistant(newMessages, products, language);
      setMessages([...newMessages, { role: 'model', content: response }]);
    } catch (err) {
      const errorMsg = language === 'sw' 
        ? "Samahani, mtandao wangu una tatizo. Unaweza kujaribu tena?"
        : "Samahani, my system is a bit slow. Can you try that again?";
      setMessages([...newMessages, { role: 'model', content: errorMsg }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {isOpen ? (
        <div className="bg-white w-80 md:w-96 h-[550px] rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.3)] flex flex-col border border-slate-100 animate-slide-up overflow-hidden">
          {/* Header */}
          <div className="bg-indigo-700 p-5 flex justify-between items-center text-white">
            <div className="flex items-center space-x-3">
              <div className="bg-white/20 p-2 rounded-xl">
                <Icons.Bot />
              </div>
              <div>
                <span className="font-black text-lg block leading-none">Aljumah</span>
                <span className="text-[10px] uppercase font-bold text-indigo-200">{language === 'sw' ? 'Mtaalamu wa Duka' : 'Store Expert'}</span>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 rounded-xl p-1.5 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-6 bg-slate-50/50">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] p-4 rounded-2xl text-sm font-medium shadow-sm leading-relaxed ${
                  msg.role === 'user' 
                    ? 'bg-indigo-700 text-white rounded-tr-none' 
                    : 'bg-white text-slate-800 rounded-tl-none border border-slate-100'
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-100 p-4 rounded-2xl rounded-tl-none flex space-x-1.5 shadow-sm">
                  <div className="w-2 h-2 bg-indigo-300 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 bg-indigo-700 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="p-5 bg-white border-t border-slate-100">
            <div className="flex space-x-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={language === 'sw' ? "Uliza kuhusu simu..." : "Ask about phone features..."}
                className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
              />
              <button 
                onClick={handleSend}
                disabled={isLoading}
                className="bg-indigo-700 text-white p-3 rounded-2xl hover:bg-indigo-600 transition-all disabled:opacity-50 shadow-lg shadow-indigo-100"
              >
                <svg className="w-6 h-6 transform rotate-90" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button 
          onClick={() => setIsOpen(true)}
          className="bg-indigo-700 text-white px-6 py-4 rounded-2xl shadow-2xl hover:bg-indigo-600 hover:scale-105 active:scale-95 transition-all group border border-white/20"
        >
          <div className="flex items-center space-x-3">
            <div className="relative">
              <Icons.Bot />
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
              </span>
            </div>
            <span className="font-black text-sm uppercase tracking-wider">
              {language === 'sw' ? 'Uliza Aljumah' : 'Ask Aljumah'}
            </span>
          </div>
        </button>
      )}
    </div>
  );
};
