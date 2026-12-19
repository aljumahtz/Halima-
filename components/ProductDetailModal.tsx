
import React from 'react';
import { Product } from '../types';
import { Icons } from '../constants';

interface ProductDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onAddToCart: (product: Product) => void;
  onShowReviews: (product: Product) => void;
}

const formatCurrency = (val: number) => 
  new Intl.NumberFormat('en-TZ', { style: 'currency', currency: 'TZS', maximumFractionDigits: 0 }).format(val);

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ 
  isOpen, 
  onClose, 
  product, 
  onAddToCart,
  onShowReviews
}) => {
  if (!isOpen || !product) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-md transition-opacity duration-300"
        onClick={onClose}
      />
      
      <div className="relative w-full max-w-4xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden animate-slide-up flex flex-col md:flex-row max-h-[90vh]">
        {/* Left: Image Section */}
        <div className="md:w-1/2 bg-slate-50 relative overflow-hidden">
          <img 
            src={product.image} 
            alt={product.name} 
            className="w-full h-full object-cover"
          />
          <button 
            onClick={onClose}
            className="absolute top-6 left-6 p-2 bg-white/80 hover:bg-white rounded-full text-slate-900 shadow-lg md:hidden"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Right: Content Section */}
        <div className="md:w-1/2 flex flex-col p-8 md:p-12 overflow-y-auto">
          <div className="flex justify-between items-start mb-4">
            <div>
              <span className="text-xs font-black text-indigo-600 uppercase tracking-[0.2em]">{product.category}</span>
              <h2 className="text-3xl font-black text-slate-900 mt-2 leading-tight">{product.name}</h2>
            </div>
            <button 
              onClick={onClose}
              className="hidden md:flex p-2 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex items-center space-x-4 mb-8">
            <span className="text-2xl font-black text-slate-900">{formatCurrency(product.price)}</span>
            <div className="h-1 w-1 bg-slate-300 rounded-full" />
            <button 
              onClick={() => onShowReviews(product)}
              className="flex items-center space-x-1 group"
            >
              <div className="flex text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <svg key={i} className={`w-3 h-3 fill-current ${i < Math.floor(product.rating) ? '' : 'text-slate-200'}`} viewBox="0 0 20 20">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                ))}
              </div>
              <span className="text-xs font-bold text-slate-400 group-hover:text-indigo-600 transition-colors uppercase tracking-widest">
                {product.reviews} Customer Feedbacks
              </span>
            </button>
          </div>

          <div className="space-y-8">
            {/* Description */}
            <div>
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Product Overview</h4>
              <p className="text-slate-600 text-sm leading-relaxed font-medium">
                {product.description}
              </p>
            </div>

            {/* Specifications */}
            {product.specs && (
              <div>
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Specifications</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
                  {Object.entries(product.specs).map(([key, value]) => (
                    <div key={key} className="flex flex-col border-b border-slate-50 pb-2">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">{key}</span>
                      <span className="text-xs font-bold text-slate-900">{value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="mt-auto pt-10 flex flex-col sm:flex-row gap-4">
            <button 
              onClick={() => onAddToCart(product)}
              className="flex-1 bg-indigo-700 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl shadow-indigo-100 hover:bg-indigo-800 transition-all flex items-center justify-center space-x-2"
            >
              <Icons.Cart />
              <span>Add to Cart</span>
            </button>
            <button 
              onClick={() => onShowReviews(product)}
              className="px-8 py-4 bg-slate-50 text-slate-900 rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:bg-slate-100 transition-all"
            >
              View Reviews
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
