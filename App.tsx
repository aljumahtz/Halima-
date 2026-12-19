import React, { useState, useMemo, useEffect } from 'react';
import { Header } from './components/Header';
import { ProductCard } from './components/ProductCard';
import { ProductSkeleton } from './components/ProductSkeleton';
import { CartDrawer } from './components/CartDrawer';
import { ChatAssistant } from './components/ChatAssistant';
import { AuthModal } from './components/AuthModal';
import { ReviewModal } from './components/ReviewModal';
import { ProfileModal } from './components/ProfileModal';
import { AdminDashboard } from './components/AdminDashboard';
import { CheckoutModal } from './components/CheckoutModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { DeliveryTracker } from './components/DeliveryTracker';
import { OrderTrackerModal } from './components/OrderTrackerModal';
import { NotificationToast } from './components/NotificationToast';
import { Footer } from './components/Footer';
import { NavigationPanel } from './components/NavigationPanel';
import { PAYMENT_PROVIDERS, TRANSLATIONS, MOCK_PRODUCTS } from './constants';
import { Product, CartItem, Category, User, SiteConfig, Language } from './types';
import { getSmartRecommendations } from './services/geminiService';
import { dbService } from './services/db';
import { notificationService } from './services/notificationService';

const App: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [language, setLanguage] = useState<Language>('en');

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [isTrackerOpen, setIsTrackerOpen] = useState(false);
  const [trackerOrderId, setTrackerOrderId] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isFiltering, setIsFiltering] = useState(false);
  const [activeReviewProduct, setActiveReviewProduct] = useState<Product | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [aiRecommendedIds, setAiRecommendedIds] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteConfig | null>(null);

  const [sortBy, setSortBy] = useState<'none' | 'price-asc' | 'price-desc'>('none');
  const [inStockOnly] = useState(false);
  const [priceFilter, setPriceFilter] = useState<string>('all');

  const t = TRANSLATIONS[language];

  useEffect(() => {
    const unsubscribe = dbService.subscribeAuth((user) => {
      setCurrentUser(user);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const initApp = async () => {
      setIsLoading(true);
      await dbService.init();
      await refreshData();
      setIsLoading(false);

      setTimeout(() => {
        const welcome = language === 'en' ? 'Welcome to Aljumahtz' : 'Karibu Aljumahtz';
        notificationService.notify(welcome, "Tanzania's trusted mobile marketplace.");
      }, 800);
    };
    initApp();
  }, []);

  const refreshData = async () => {
    try {
      const [productRes, fetchedConfig] = await Promise.all([
        dbService.getProducts(),
        dbService.getConfig(),
      ]);
      setProducts(productRes.products.length > 0 ? productRes.products : MOCK_PRODUCTS);
      setSiteConfig(fetchedConfig);
    } catch {
      setProducts(MOCK_PRODUCTS);
    }
  };

  useEffect(() => {
    if (isLoading) return;
    setIsFiltering(true);
    const timer = setTimeout(() => setIsFiltering(false), 300);
    return () => clearTimeout(timer);
  }, [selectedCategory, sortBy, inStockOnly, priceFilter]);

  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (searchQuery) {
      if (aiRecommendedIds.length > 0) {
        list = list.filter((p) => aiRecommendedIds.includes(p.id));
      } else {
        const q = searchQuery.toLowerCase();
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            (p.brand || '').toLowerCase().includes(q)
        );
      }
    }

    if (selectedCategory !== 'All') {
      list = list.filter((p) => p.category === selectedCategory);
    }

    if (inStockOnly) list = list.filter((p) => p.stock > 0);

    if (priceFilter === 'under-1m') list = list.filter((p) => p.price < 1000000);
    if (priceFilter === 'over-1m') list = list.filter((p) => p.price >= 1000000);

    if (sortBy === 'price-asc') list.sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') list.sort((a, b) => b.price - a.price);

    return list;
  }, [searchQuery, selectedCategory, products, sortBy, inStockOnly, priceFilter, aiRecommendedIds]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.length > 5 && products.length > 0) {
        setIsAiLoading(true);
        try {
          const ids = await getSmartRecommendations(searchQuery, products);
          setAiRecommendedIds(ids);
        } catch (err) {
          console.error('AI Recommendation Error:', err);
        } finally {
          setIsAiLoading(false);
        }
      } else {
        setAiRecommendedIds([]);
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [searchQuery, products]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    setIsCartOpen(true);
    notificationService.notify(
      language === 'sw' ? 'Kikapu Kimesasishwa' : 'Cart Updated',
      `${product.name} +1`,
      'success'
    );
  };

  const toggleWishlist = (id: string) => {
    setWishlist((prev) =>
      prev.includes(id) ? prev.filter((wId) => wId !== id) : [...prev, id]
    );
  };

  const handleAuthSuccess = (userData: User) => {
    setCurrentUser(userData);
    setIsAuthOpen(false);
    notificationService.notify('Welcome', `Karibu, ${userData.name}!`, 'success');
  };

  const handleLogout = async () => {
    await dbService.signOutUser();
    setCurrentUser(null);
    notificationService.notify('Signed Out', 'Karibu tena Aljumahtz!');
  };

  const openTrackerForOrder = (orderCode: string) => {
    setTrackerOrderId(orderCode);
    setIsTrackerOpen(true);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <img src="/pwa-192x192.png" alt="Aljumahtz" className="w-16 h-16 rounded-2xl shadow-lg mb-5 animate-pulse" />
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
          Connecting to Kariakoo Hub...
        </p>
      </div>
    );
  }

  const showSkeleton = isFiltering || isAiLoading;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 selection:bg-sky-100 selection:text-sky-900">
      <NotificationToast />

      {siteConfig?.isPromoActive && (
        <div className="bg-gradient-to-r from-[#001633] via-[#003d7a] to-[#00559c] text-white text-center py-2.5 px-4 text-[10px] font-black uppercase tracking-[0.18em] relative z-[150]">
          {siteConfig.promoBanner}
        </div>
      )}

      <Header
        cartCount={cart.reduce((acc, item) => acc + item.quantity, 0)}
        wishlistCount={wishlist.length}
        onCartToggle={() => setIsCartOpen(!isCartOpen)}
        onSearch={setSearchQuery}
        onAuthToggle={() => setIsAuthOpen(true)}
        onProfileToggle={() => setIsProfileOpen(true)}
        onAdminToggle={() => setIsAdminOpen(true)}
        onMenuToggle={() => setIsNavOpen(true)}
        user={currentUser}
        onLogout={handleLogout}
        language={language}
        onLanguageChange={setLanguage}
      />

      <NavigationPanel
        isOpen={isNavOpen}
        onClose={() => setIsNavOpen(false)}
        user={currentUser}
        onAuthToggle={() => {
          setIsNavOpen(false);
          setIsAuthOpen(true);
        }}
        onCategorySelect={(cat) => {
          setSelectedCategory(cat);
          setIsNavOpen(false);
        }}
        onTrackDelivery={() => {
          setIsNavOpen(false);
          setTrackerOrderId('');
          setIsTrackerOpen(true);
        }}
        language={language}
        onLanguageChange={setLanguage}
      />

      <main className="flex-grow max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
        {/* Hero */}
        <section className="mb-10 relative overflow-hidden rounded-[3rem] bg-gradient-to-br from-[#001633] via-[#002b5c] to-[#00559c] text-white p-10 md:p-20 border border-white/10 shadow-2xl">
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center space-x-3 bg-white/10 backdrop-blur-md px-4 py-2 rounded-2xl mb-8 border border-white/15">
              <span className="flex h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-widest text-sky-100">
                {language === 'sw' ? 'Soko la Kidigitali Tanzania' : 'Live Tanzania Marketplace'}
              </span>
            </div>
            <h1 className="text-5xl md:text-7xl font-black mb-6 leading-[0.95] tracking-tighter">
              {t.heroTitle} <br />
              <span className="text-[#00d2ff]">{t.heroSub}</span>
            </h1>
            <p className="text-lg text-sky-100/80 mb-10 max-w-lg leading-relaxed font-medium">
              {t.heroDesc}
            </p>
            <div className="flex flex-wrap gap-4">
              <button
                onClick={() => {
                  const el = document.getElementById('market-grid');
                  el?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="bg-white text-[#001633] px-9 py-4 rounded-[2rem] font-black uppercase text-xs tracking-widest hover:bg-[#00d2ff] hover:text-[#001633] transition-all shadow-xl"
              >
                {language === 'sw' ? 'Anza Kununua' : 'Explore Market'}
              </button>
              <button
                onClick={() => {
                  setTrackerOrderId('');
                  setIsTrackerOpen(true);
                }}
                className="bg-white/10 text-white border border-white/20 px-8 py-4 rounded-[2rem] font-black uppercase text-xs tracking-widest hover:bg-white/20 transition-all"
              >
                {t.trackOrder}
              </button>
            </div>
          </div>
          <div className="hidden lg:flex items-center justify-center absolute right-14 top-1/2 -translate-y-1/2 opacity-90">
            <img src="/pwa-512x512.png" alt="Aljumahtz Logo" className="w-64 h-64 rounded-[3rem] shadow-2xl border border-white/15" />
          </div>
        </section>

        {/* Accepted Tanzanian Payment Methods Strip */}
        <section className="mb-10 bg-white rounded-[2rem] border border-slate-100 shadow-sm px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
            {language === 'sw' ? 'Tunakubali Malipo' : 'Accepted in Tanzania'}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {PAYMENT_PROVIDERS.map((p) => (
              <span
                key={p.id}
                className={`px-2.5 py-1 rounded-lg text-[9px] font-black tracking-wider ${p.accentClass}`}
              >
                {p.shortLabel}
              </span>
            ))}
          </div>
        </section>

        {/* Filter Bar */}
        <div id="market-grid" className="bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm mb-12 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center space-x-2 overflow-x-auto no-scrollbar pb-2 lg:pb-0">
            {['All', ...Object.values(Category)].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-6 py-2.5 rounded-2xl whitespace-nowrap text-[10px] font-black uppercase tracking-widest transition-all ${
                  selectedCategory === cat
                    ? 'bg-[#003d7a] text-white shadow-lg'
                    : 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                }`}
              >
                {cat === 'All' ? t.all : cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <select
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value)}
              className="bg-slate-50 border-0 rounded-2xl px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-slate-600 focus:ring-2 focus:ring-[#00559c]"
            >
              <option value="all">{t.filterRange}</option>
              <option value="under-1m">{language === 'sw' ? 'Chini ya 1M' : 'Under 1M TZS'}</option>
              <option value="over-1m">{language === 'sw' ? 'Zaidi ya 1M' : 'Over 1M TZS'}</option>
            </select>

            <button
              onClick={() => setSortBy(sortBy === 'price-asc' ? 'price-desc' : 'price-asc')}
              className="bg-slate-50 px-5 py-2.5 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-600 border border-transparent hover:border-slate-200"
            >
              {t.filterSort}: {sortBy === 'none' ? 'Featured' : sortBy === 'price-asc' ? 'Low-High' : 'High-Low'}
            </button>
          </div>
        </div>

        {/* Product Grid */}
        <div className="min-h-[400px]">
          {showSkeleton ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-10">
              {Array.from({ length: 8 }).map((_, i) => (
                <ProductSkeleton key={i} />
              ))}
            </div>
          ) : filteredProducts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-10">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted={wishlist.includes(product.id)}
                  onAddToCart={addToCart}
                  onToggleWishlist={toggleWishlist}
                  onShowReviews={(p) => {
                    setActiveReviewProduct(p);
                    setIsReviewOpen(true);
                  }}
                  onShowDetails={(p) => {
                    setSelectedProduct(p);
                    setIsDetailOpen(true);
                  }}
                  language={language}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-32 bg-white rounded-[3rem] border border-dashed border-slate-200 animate-slide-up">
              <div className="text-6xl mb-6 opacity-20">🔎</div>
              <h3 className="text-2xl font-black text-slate-900">{t.noProducts}</h3>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setPriceFilter('all');
                }}
                className="mt-6 text-[#00559c] font-black uppercase tracking-widest text-xs hover:underline"
              >
                {t.reset}
              </button>
            </div>
          )}
        </div>
      </main>

      <DeliveryTracker />
      <Footer storeName={siteConfig?.storeName} language={language} />

      {/* Modals */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        onRemove={(id) => setCart((prev) => prev.filter((i) => i.id !== id))}
        onUpdateQuantity={(id, d) =>
          setCart((prev) =>
            prev.map((i) => (i.id === id ? { ...i, quantity: Math.max(1, i.quantity + d) } : i))
          )
        }
        onProceedToCheckout={() => {
          setIsCartOpen(false);
          setIsCheckoutOpen(true);
        }}
        language={language}
      />

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} onSuccess={handleAuthSuccess} />

      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={currentUser}
        onUpdate={(u) => setCurrentUser(u)}
        onTrackOrder={openTrackerForOrder}
      />

      <ReviewModal
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
        product={activeReviewProduct}
        user={currentUser}
        onAuthTrigger={() => {
          setIsReviewOpen(false);
          setIsAuthOpen(true);
        }}
      />

      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        cartItems={cart}
        user={currentUser}
        siteConfig={siteConfig}
        onRequestAuth={() => setIsAuthOpen(true)}
        onTrackOrder={openTrackerForOrder}
        onSuccess={() => {
          setCart([]);
        }}
        language={language}
      />

      <ProductDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        product={selectedProduct}
        onAddToCart={addToCart}
        onShowReviews={(p) => {
          setIsDetailOpen(false);
          setActiveReviewProduct(p);
          setIsReviewOpen(true);
        }}
      />

      <OrderTrackerModal
        isOpen={isTrackerOpen}
        onClose={() => setIsTrackerOpen(false)}
        initialOrderId={trackerOrderId}
        language={language}
      />

      <AdminDashboard
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        onDataChange={refreshData}
      />

      <ChatAssistant products={products} language={language} />
    </div>
  );
};

export default App;
