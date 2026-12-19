
import React from 'react';
import { Product, Language } from '../types';
import { Icons, TRANSLATIONS } from '../constants';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  onAddToCart: (product: Product) => void;
  onToggleWishlist: (id: string) => void;
  onShowReviews: (product: Product) => void;
  onShowDetails: (product: Product) => void;
  language: Language;
}

export const ProductCard: React.FC<ProductCardProps> = ({ 
  product, 
  isWishlisted, 
  onAddToCart, 
  onToggleWishlist,
  onShowReviews,
  onShowDetails,
  language
}) => {
  const t = TRANSLATIONS[language];
  const formatCurrency = (val: number) => 
    new Intl.NumberFormat(language === 'sw' ? 'en-TZ' : 'en-US', { 
      style: 'currency', 
      currency: 'TZS', 
      maximumFractionDigits: 0 
    }).format(val);

  return (
    <div className="group relative bg-white border border-slate-200 rounded-[2rem] overflow-hidden hover:shadow-2xl transition-all duration-500 animate-slide-up flex flex-col">
      {/* Clickable Area for Details */}
      <button 
        onClick={() => onShowDetails(product)}
        className="relative block w-full text-left focus:outline-none"
      >
        <div className="aspect-square overflow-hidden bg-slate-50 relative">
          <img
            src={product.image}
            alt={product.name}
            className="w-full h-full object-cover scale-100 group-hover:scale-110 group-hover:rotate-1 transition-transform duration-700 ease-in-out"
          />
          
          <div className="absolute top-4 left-4 flex flex-col gap-2">
            {product.stock < 5 && (
              <div className="bg-red-500 text-white text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest shadow-lg">
                {language === 'sw' ? 'Mwisho' : 'Low Stock'}
              </div>
            )}
            <div className="bg-white/90 backdrop-blur-md text-slate-900 text-[9px] font-black px-2.5 py-1 rounded-full uppercase tracking-widest shadow-sm">
              {product.category}
            </div>
          </div>
        </div>

        <div className="p-6 pb-2">
          <h3 className="text-lg font-black text-slate-900 line-clamp-1 group-hover:text-indigo-700 transition-colors">{product.name}</h3>
          <p className="text-sm text-slate-500 line-clamp-2 mt-2 h-10 leading-relaxed font-medium">
            {product.description}
          </p>
          <div className="mt-4">
            <span className="text-xl font-black text-slate-900">
              {formatCurrency(product.price)}
            </span>
          </div>
        </div>
      </button>

      {/* Action Buttons */}
      <div className="p-6 pt-0 mt-auto">
        <div className="flex items-center justify-between mb-4 pt-4 border-t border-slate-50">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onShowReviews(product);
            }}
            className="flex items-center space-x-1 group/rating"
          >
            <div className="flex text-amber-400">
              <svg className="w-3 h-3 fill-current" viewBox="0 0 20 20"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
            </div>
            <span className="text-[10px] text-slate-400 font-black uppercase tracking-widest">{product.rating}</span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist(product.id);
            }}
            className={`p-2 rounded-xl transition-all duration-300 transform active:scale-75 ${
              isWishlisted 
                ? 'bg-red-50 text-red-500 shadow-sm' 
                : 'bg-slate-50 text-slate-400 hover:text-red-500'
            }`}
          >
            {isWishlisted ? <Icons.HeartFilled /> : <Icons.Heart />}
          </button>
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            onAddToCart(product);
          }}
          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-700 active:scale-95 transition-all shadow-lg hover:shadow-indigo-100"
        >
          {t.addToCart}
        </button>
      </div>
    </div>
  );
};
