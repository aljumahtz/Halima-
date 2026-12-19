
import React from 'react';

export const ProductSkeleton: React.FC = () => {
  return (
    <div className="bg-white border border-slate-100 rounded-[2rem] overflow-hidden flex flex-col animate-pulse">
      {/* Image Placeholder */}
      <div className="aspect-square bg-slate-100 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full animate-[shimmer_1.5s_infinite]" />
      </div>

      {/* Content Placeholder */}
      <div className="p-6 pb-2 space-y-3">
        <div className="h-3 w-1/3 bg-slate-100 rounded-full" />
        <div className="h-5 w-3/4 bg-slate-100 rounded-full" />
        <div className="space-y-2">
          <div className="h-3 w-full bg-slate-50 rounded-full" />
          <div className="h-3 w-5/6 bg-slate-50 rounded-full" />
        </div>
        <div className="h-6 w-1/2 bg-slate-100 rounded-full mt-4" />
      </div>

      {/* Footer Placeholder */}
      <div className="p-6 pt-0 mt-auto">
        <div className="flex items-center justify-between mb-4 pt-4 border-t border-slate-50">
          <div className="h-3 w-12 bg-slate-50 rounded-full" />
          <div className="h-8 w-8 bg-slate-50 rounded-xl" />
        </div>
        <div className="h-12 w-full bg-slate-100 rounded-2xl" />
      </div>
      
      <style>{`
        @keyframes shimmer {
          100% { transform: translateX(100%); }
        }
      `}</style>
    </div>
  );
};
