import React, { useState, useEffect } from 'react';
import { Product, Category, Review, User, Order, SiteConfig } from '../types';
import { dbService } from '../services/db';
import { auth } from '../services/firebase';
import { generateProductCopy } from '../services/geminiService';
import { notificationService } from '../services/notificationService';
import {
  AdminAzamPayLedgerResponse,
  fetchAdminAzamPayTransactions,
  fetchAzamPayPartners,
} from '../services/paymentService';
import { DEFAULT_LIPA_NUMBER, DEFAULT_SUPPORT_PHONE, Icons } from '../constants';

interface AdminDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  onDataChange: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ isOpen, onClose, onDataChange }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'orders' | 'azampay' | 'reviews' | 'users' | 'settings'>('overview');
  const [products, setProducts] = useState<Product[]>([]);
  const [fromFirestore, setFromFirestore] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [stats, setStats] = useState<{ totalRevenue: number; orderCount: number; userCount: number; lowStockCount: number } | null>(null);
  const [reviews, setReviews] = useState<Array<Review & { productId: string }>>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [productSearchQuery, setProductSearchQuery] = useState('');
  const [isSeeding, setIsSeeding] = useState(false);
  const [isGeneratingCopy, setIsGeneratingCopy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [azamLedger, setAzamLedger] = useState<AdminAzamPayLedgerResponse | null>(null);
  const [azamError, setAzamError] = useState<string | null>(null);
  const [azamPartners, setAzamPartners] = useState<string | null>(null);
  const [isCheckingPartners, setIsCheckingPartners] = useState(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);

  const fetchAllData = async () => {
    setLoadError(null);
    try {
      const [prodRes, o, c, r, u] = await Promise.all([
        dbService.getProducts(),
        dbService.getOrders(),
        dbService.getConfig(),
        dbService.getAllReviews(),
        dbService.getUsers(),
      ]);
      const s = await dbService.getStats(prodRes.products, o, u);
      setProducts(prodRes.products);
      setFromFirestore(prodRes.fromFirestore);
      setOrders(o);
      setStats(s);
      setConfig(c);
      setReviews(r);
      setUsers(u);
    } catch (err: any) {
      console.error('Admin fetch error:', err);
      setLoadError('Could not load all admin records. Confirm you are signed in as the store admin.');
    }
  };

  const fetchAzamPayData = async () => {
    setAzamError(null);
    try {
      const ledger = await fetchAdminAzamPayTransactions();
      setAzamLedger(ledger);
    } catch (err: any) {
      setAzamError(err?.message || 'Could not reach AzamPay backend.');
    }
  };

  const handleCheckPartners = async () => {
    setIsCheckingPartners(true);
    setAzamPartners(null);
    try {
      const res = await fetchAzamPayPartners();
      setAzamPartners(JSON.stringify(res.partners, null, 2));
      notificationService.notify('AzamPay Connected', `Loaded live partners (${res.environment}).`, 'success');
    } catch (err: any) {
      setAzamError(err?.message || 'Could not query AzamPay partners.');
    } finally {
      setIsCheckingPartners(false);
    }
  };

  const handleDownloadZip = async () => {
    setIsDownloadingZip(true);
    try {
      const user = auth.currentUser;
      if (!user) {
        throw new Error('Please sign in with the admin Google account first.');
      }
      const idToken = await user.getIdToken();
      const res = await fetch('/api/admin/export-zip', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({} as { error?: string }));
        throw new Error(errBody.error || `Download failed (HTTP ${res.status}).`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aljumahtz-mobiles-store.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notificationService.notify('ZIP Exported', 'Downloaded aljumahtz-mobiles-store.zip.', 'success');
    } catch (err: any) {
      notificationService.notify('Export Failed', err?.message || 'Could not download ZIP archive.', 'warning');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchAllData();
      fetchAzamPayData();
    }
  }, [isOpen]);

  const filteredAdminProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(productSearchQuery.toLowerCase()) ||
      p.id.toLowerCase().includes(productSearchQuery.toLowerCase())
  );

  if (!isOpen) return null;

  const handleSeedCatalog = async () => {
    setIsSeeding(true);
    try {
      const count = await dbService.seedCatalog();
      notificationService.notify('Catalog Seeded', `${count} Tanzania products saved to Firestore.`, 'success');
      await fetchAllData();
      onDataChange();
    } catch {
      notificationService.notify('Seed Failed', 'Make sure you are signed in as the admin account.', 'warning');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const isNew = !editingProduct.id;
    const product: Product = {
      id: editingProduct.id || 'PRD-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
      name: editingProduct.name || '',
      price: Number(editingProduct.price) || 0,
      category: editingProduct.category || Category.SMARTPHONES,
      stock: Number(editingProduct.stock) || 0,
      description: editingProduct.description || '',
      rating: Number(editingProduct.rating) || 4.8,
      reviews: Number(editingProduct.reviews) || 0,
      image: editingProduct.image || '',
      brand: editingProduct.brand || '',
      warranty: editingProduct.warranty || '12 Months Official TZ Warranty',
      specs: editingProduct.specs,
    };
    await dbService.saveProduct(product);
    notificationService.notify(
      isNew ? 'Product Added' : 'Product Updated',
      `${product.name} saved to Firestore.`,
      'success'
    );
    await fetchAllData();
    setEditingProduct(null);
    onDataChange();
  };

  const handleDeleteProduct = async (id: string) => {
    await dbService.deleteProduct(id);
    notificationService.notify('Deleted', 'Product removed from Firestore.');
    await fetchAllData();
    onDataChange();
  };

  const handleGenerateCopy = async () => {
    if (!editingProduct?.name) return;
    setIsGeneratingCopy(true);
    try {
      const copy = await generateProductCopy(editingProduct as Product);
      setEditingProduct({ ...editingProduct, description: copy });
      notificationService.notify('AI Copy Ready', 'Generated localized Tanzania product description.', 'success');
    } catch (err: any) {
      notificationService.notify('AI Unavailable', err?.message || 'Could not generate copy.', 'warning');
    } finally {
      setIsGeneratingCopy(false);
    }
  };

  const handleUpdateConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    await dbService.updateConfig(config);
    notificationService.notify('Settings Saved', 'Store config updated in Firestore.', 'success');
    if (config.isPromoActive) {
      notificationService.promotionAlert(config.promoBanner);
    }
    await fetchAllData();
    onDataChange();
  };

  const handleUpdateOrderStatus = async (oId: string, status: Order['status']) => {
    await dbService.updateOrderStatus(oId, status);
    notificationService.orderStatusUpdate(oId, status);
    await fetchAllData();
    onDataChange();
  };

  const handleDeleteReview = async (productId: string, reviewId: string) => {
    await dbService.deleteReview(productId, reviewId);
    await fetchAllData();
    onDataChange();
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      maximumFractionDigits: 0,
    }).format(val);

  return (
    <div className="fixed inset-0 z-[180] flex items-center justify-center bg-slate-900/95 backdrop-blur-xl">
      <div className="bg-white w-full h-full md:w-[98%] md:h-[95%] md:rounded-[3rem] shadow-2xl flex flex-col overflow-hidden">
        <div className="flex flex-1 overflow-hidden">
          <aside className="w-72 bg-slate-50 border-r border-slate-100 p-8 hidden md:flex flex-col">
            <div className="mb-10 flex items-center space-x-3">
              <img src="/pwa-192x192.png" alt="Aljumahtz" className="w-10 h-10 rounded-xl shadow" />
              <div>
                <span className="text-xl font-black text-slate-900 tracking-tighter">Command</span>
                <p className="text-[10px] font-black text-[#00559c] uppercase tracking-widest leading-none">
                  Aljumahtz Pro
                </p>
              </div>
            </div>

            <nav className="flex-1 space-y-1">
              <NavButton active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} icon="⚡" label="Overview" />
              <NavButton active={activeTab === 'products'} onClick={() => setActiveTab('products')} icon="📦" label="Inventory" />
              <NavButton active={activeTab === 'orders'} onClick={() => setActiveTab('orders')} icon="💸" label="Orders" />
              <NavButton active={activeTab === 'azampay'} onClick={() => setActiveTab('azampay')} icon="📲" label="AzamPay API" />
              <NavButton active={activeTab === 'reviews'} onClick={() => setActiveTab('reviews')} icon="💬" label="Feedback" />
              <NavButton active={activeTab === 'users'} onClick={() => setActiveTab('users')} icon="👥" label="Customers" />
              <div className="h-px bg-slate-200 my-4 mx-2" />
              <NavButton active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} icon="⚙️" label="Store Settings" />
            </nav>

            <div className="mt-auto space-y-2">
              <div className="px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center space-x-2 bg-emerald-50 text-emerald-700 border border-emerald-100">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Live Firestore DB</span>
              </div>
              <button
                onClick={onClose}
                className="w-full py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-50 transition-all"
              >
                Return to Store
              </button>
            </div>
          </aside>

          <main className="flex-1 flex flex-col overflow-hidden bg-white">
            <header className="p-6 md:p-8 border-b border-slate-100 flex flex-wrap gap-3 justify-between items-center">
              <div>
                <h2 className="text-2xl font-black text-slate-900 capitalize leading-none">{activeTab}</h2>
                <p className="text-xs text-slate-400 font-bold mt-1">Aljumahtz Kariakoo Hub • Firestore Console</p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  disabled={isDownloadingZip}
                  className="bg-slate-900 text-white px-5 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow hover:bg-slate-800 disabled:opacity-60"
                >
                  {isDownloadingZip ? 'Preparing ZIP...' : 'Download ZIP'}
                </button>
                {!fromFirestore && (
                  <button
                    onClick={handleSeedCatalog}
                    disabled={isSeeding}
                    className="bg-amber-500 text-white px-5 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest shadow hover:bg-amber-600 disabled:opacity-60"
                  >
                    {isSeeding ? 'Seeding...' : 'Seed TZ Catalog to DB'}
                  </button>
                )}
                {activeTab === 'products' && (
                  <button
                    onClick={() =>
                      setEditingProduct({
                        name: '',
                        brand: '',
                        warranty: '12 Months Official TZ Warranty',
                        price: 0,
                        category: Category.SMARTPHONES,
                        stock: 10,
                        description: '',
                        rating: 4.8,
                        reviews: 0,
                        image: '',
                      })
                    }
                    className="bg-[#003d7a] text-white px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg hover:bg-[#00559c]"
                  >
                    + Create Product
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="md:hidden px-4 py-2 bg-slate-100 rounded-xl text-xs font-black text-slate-600"
                >
                  Close
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-6 md:p-8 bg-slate-50/40">
              {loadError && (
                <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-100 text-red-600 text-xs font-bold">
                  {loadError}
                </div>
              )}

              {activeTab === 'overview' && stats && (
                <div className="space-y-8 animate-slide-up">
                  {!fromFirestore && (
                    <div className="bg-amber-50 border border-amber-200 rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h3 className="text-sm font-black text-amber-900">Your Firestore catalog is empty</h3>
                        <p className="text-xs text-amber-700 font-medium mt-1">
                          Click "Seed TZ Catalog to DB" to save the 8 realistic Tanzanian devices and store settings permanently into Firestore.
                        </p>
                      </div>
                      <button
                        onClick={handleSeedCatalog}
                        disabled={isSeeding}
                        className="bg-amber-600 text-white px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-amber-700 shrink-0"
                      >
                        {isSeeding ? 'Seeding...' : 'Seed Now'}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <StatCard label="Verified Revenue" value={formatCurrency(stats.totalRevenue)} color="text-[#003d7a]" sub="Paid / Shipped / Delivered" />
                    <StatCard label="Total Orders" value={stats.orderCount.toString()} color="text-slate-900" sub="Stored in Firestore" />
                    <StatCard label="Customers" value={stats.userCount.toString()} color="text-slate-900" sub="Google Auth Profiles" />
                    <StatCard label="Low Stock" value={stats.lowStockCount.toString()} color={stats.lowStockCount > 0 ? 'text-red-500' : 'text-emerald-600'} sub="Below 6 units" />
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                      <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-6">Recent Orders</h3>
                      <div className="space-y-4">
                        {orders.length > 0 ? (
                          orders.slice(0, 5).map((o) => (
                            <div key={o.id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                              <div>
                                <p className="text-xs font-black text-slate-900">{o.userName}</p>
                                <p className="text-[10px] text-slate-400 font-bold">
                                  #{o.orderCode} • {o.paymentProviderLabel}
                                </p>
                              </div>
                              <span className="text-xs font-black text-[#003d7a]">{formatCurrency(o.total)}</span>
                            </div>
                          ))
                        ) : (
                          <p className="text-center py-8 text-xs text-slate-400 font-bold uppercase tracking-widest">No orders yet</p>
                        )}
                      </div>
                    </div>

                    <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                      <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-6">Inventory Health</h3>
                      <div className="space-y-4">
                        {[...products]
                          .sort((a, b) => a.stock - b.stock)
                          .slice(0, 5)
                          .map((p) => (
                            <div key={p.id} className="flex items-center justify-between py-1">
                              <div className="flex items-center space-x-3">
                                <img src={p.image} className="w-9 h-9 rounded-lg object-cover" alt="" />
                                <span className="text-xs font-bold text-slate-900 truncate max-w-[160px]">{p.name}</span>
                              </div>
                              <span
                                className={`text-[10px] font-black px-2 py-1 rounded-md ${
                                  p.stock < 6 ? 'bg-red-50 text-red-500' : 'bg-emerald-50 text-emerald-600'
                                }`}
                              >
                                {p.stock} units
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'settings' && config && (
                <div className="max-w-2xl mx-auto animate-slide-up">
                  <div className="bg-white p-8 sm:p-10 rounded-[2.5rem] shadow-sm border border-slate-100">
                    <h3 className="text-xl font-black text-slate-900 mb-6">Store & Tanzania Payment Config</h3>
                    <form onSubmit={handleUpdateConfig} className="space-y-5">
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Store Brand Name</label>
                        <input
                          className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold"
                          value={config.storeName}
                          onChange={(e) => setConfig({ ...config, storeName: e.target.value })}
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Lipa Namba (Selcom/Till)</label>
                          <input
                            className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold"
                            value={config.lipaNumber || DEFAULT_LIPA_NUMBER}
                            onChange={(e) => setConfig({ ...config, lipaNumber: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Support Phone (TZ)</label>
                          <input
                            className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold"
                            value={config.supportPhone || DEFAULT_SUPPORT_PHONE}
                            onChange={(e) => setConfig({ ...config, supportPhone: e.target.value })}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Promotion Banner Message</label>
                        <textarea
                          rows={2}
                          className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold resize-none"
                          value={config.promoBanner}
                          onChange={(e) => setConfig({ ...config, promoBanner: e.target.value })}
                        />
                      </div>
                      <div className="flex items-center space-x-3">
                        <input
                          type="checkbox"
                          id="promo-toggle"
                          checked={config.isPromoActive}
                          onChange={(e) => setConfig({ ...config, isPromoActive: e.target.checked })}
                          className="w-4 h-4 accent-[#003d7a]"
                        />
                        <label htmlFor="promo-toggle" className="text-xs font-black uppercase tracking-widest text-slate-600">
                          Show Promotion Banner
                        </label>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Base Kariakoo Delivery Fee (TZS)</label>
                        <input
                          type="number"
                          className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold"
                          value={config.deliveryFee}
                          onChange={(e) => setConfig({ ...config, deliveryFee: parseInt(e.target.value, 10) || 0 })}
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-[#003d7a] text-white py-4 rounded-2xl font-black uppercase text-xs tracking-widest shadow-xl hover:bg-[#00559c]"
                      >
                        Save to Firestore
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {activeTab === 'orders' && (
                <div className="space-y-4 animate-slide-up">
                  {orders.length > 0 ? (
                    orders.map((o) => (
                      <div key={o.id} className="bg-white border border-slate-100 rounded-3xl p-6 hover:shadow-md transition-all">
                        <div className="flex flex-wrap justify-between items-start gap-4">
                          <div>
                            <p className="text-[10px] font-black text-[#00559c] uppercase tracking-widest">
                              #{o.orderCode} • {o.paymentReference}
                            </p>
                            <h4 className="text-sm font-black text-slate-900 mt-1">{o.userName} ({o.phone})</h4>
                            <p className="text-xs text-slate-500 font-medium mt-1">
                              {o.items.length} item(s) • {o.paymentProviderLabel}
                              {o.paymentAccountHint ? ` (${o.paymentAccountHint})` : ''}
                            </p>
                            <p className="text-[11px] text-slate-400 font-bold mt-1">{o.region} — {o.address}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-black text-slate-900">{formatCurrency(o.total)}</p>
                            <select
                              value={o.status}
                              onChange={(e) => handleUpdateOrderStatus(o.orderCode, e.target.value as Order['status'])}
                              className="mt-2 text-[10px] font-black uppercase tracking-widest border border-slate-200 bg-slate-50 rounded-lg px-3 py-1.5"
                            >
                              <option value="pending">Pending</option>
                              <option value="paid">Paid</option>
                              <option value="shipped">In Transit</option>
                              <option value="delivered">Delivered</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
                      <p className="text-sm font-black text-slate-400 uppercase tracking-widest">No orders processed yet</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'azampay' && (
                <div className="space-y-6 animate-slide-up">
                  {azamError && (
                    <div className="p-4 rounded-2xl bg-red-50 border border-red-100 text-red-700 text-xs font-bold">
                      {azamError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <StatCard
                      label="Gateway Status"
                      value={azamLedger?.configured ? (azamLedger.environment === 'production' ? 'LIVE PROD' : 'SANDBOX') : 'UNCONFIGURED'}
                      color={azamLedger?.configured ? 'text-emerald-600' : 'text-amber-600'}
                      sub={azamLedger?.configured ? 'Merchant secrets active' : 'Add secrets in Settings'}
                    />
                    <StatCard
                      label="Webhook Security"
                      value={azamLedger?.callbackConfigured ? 'PROTECTED' : 'LOCKED (503)'}
                      color={azamLedger?.callbackConfigured ? 'text-emerald-600' : 'text-amber-600'}
                      sub="AZAMPAY_CALLBACK_SECRET"
                    />
                    <StatCard
                      label="Backend Ledger"
                      value={(azamLedger?.totalCount ?? 0).toString()}
                      color="text-[#003d7a]"
                      sub="Persisted server transactions"
                    />
                  </div>

                  <div className="bg-white rounded-[2.5rem] p-6 sm:p-8 border border-slate-100 shadow-sm space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-black text-slate-900">AzamPay Tanzania Backend Endpoints</h3>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">
                          Register this webhook URL in your AzamPay merchant dashboard.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={fetchAzamPayData}
                          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-700"
                        >
                          Refresh Ledger
                        </button>
                        <button
                          type="button"
                          onClick={handleCheckPartners}
                          disabled={isCheckingPartners}
                          className="px-4 py-2 bg-[#003d7a] hover:bg-[#00559c] rounded-xl text-[10px] font-black uppercase tracking-widest text-white disabled:opacity-50"
                        >
                          {isCheckingPartners ? 'Checking...' : 'Test Live Partners'}
                        </button>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                      <code className="text-xs font-bold text-slate-800 break-all">
                        {`${window.location.origin}/api/payments/azampay/callback`}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}/api/payments/azampay/callback`);
                          notificationService.notify('Copied', 'AzamPay callback URL copied.');
                        }}
                        className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black uppercase text-[#00559c]"
                      >
                        Copy URL
                      </button>
                    </div>

                    {azamLedger && azamLedger.missingKeys.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 space-y-1">
                        <p className="font-black">Missing required secrets in Settings → Secrets:</p>
                        <p className="font-mono font-bold">{azamLedger.missingKeys.join(', ')}</p>
                        <p className="text-amber-800">
                          Also set <code>AZAMPAY_CALLBACK_SECRET</code> to verify webhooks and <code>AZAMPAY_ENV=production</code> when ready for live charges.
                        </p>
                      </div>
                    )}

                    {azamPartners && (
                      <pre className="bg-slate-900 text-emerald-300 rounded-2xl p-4 text-[11px] overflow-x-auto max-h-56">
                        {azamPartners}
                      </pre>
                    )}
                  </div>

                  <div className="bg-white rounded-[2rem] overflow-x-auto border border-slate-100">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 border-b border-slate-100">
                        <tr>
                          <th className="px-5 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Order / Ext ID</th>
                          <th className="px-5 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Channel</th>
                          <th className="px-5 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Account</th>
                          <th className="px-5 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Amount</th>
                          <th className="px-5 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                          <th className="px-5 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Gateway Ref</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {azamLedger && azamLedger.transactions.length > 0 ? (
                          azamLedger.transactions.map((tx) => (
                            <tr key={tx.externalId} className="hover:bg-slate-50">
                              <td className="px-5 py-4 text-xs">
                                <p className="font-black text-slate-900">#{tx.orderCode}</p>
                                <p className="text-[10px] text-slate-400 font-mono">{tx.externalId}</p>
                              </td>
                              <td className="px-5 py-4 text-xs font-bold text-slate-700 uppercase">
                                {tx.provider} ({tx.channel})
                              </td>
                              <td className="px-5 py-4 text-xs font-mono text-slate-600">{tx.maskedAccount}</td>
                              <td className="px-5 py-4 text-xs font-black text-[#003d7a]">{formatCurrency(tx.amount)}</td>
                              <td className="px-5 py-4 text-xs">
                                <span
                                  className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase ${
                                    tx.status === 'paid'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : tx.status === 'failed'
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-amber-100 text-amber-700'
                                  }`}
                                >
                                  {tx.status}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-xs font-mono text-slate-500">{tx.transactionId || '—'}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="px-5 py-12 text-center text-xs font-bold text-slate-400 uppercase tracking-widest">
                              No AzamPay transactions yet
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'products' && (
                <div className="space-y-6 animate-slide-up">
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                      <Icons.Search />
                    </div>
                    <input
                      type="text"
                      placeholder="Search by product name or ID..."
                      value={productSearchQuery}
                      onChange={(e) => setProductSearchQuery(e.target.value)}
                      className="w-full pl-12 pr-4 py-4 bg-white border border-slate-200 rounded-2xl text-sm font-bold focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3">
                    {filteredAdminProducts.map((p) => (
                      <div key={p.id} className="bg-white p-4 rounded-2xl border border-slate-100 flex flex-wrap items-center justify-between gap-4 hover:border-sky-200 transition-colors">
                        <div className="flex items-center space-x-4 min-w-0">
                          <img src={p.image} className="w-12 h-12 rounded-xl object-cover" alt="" />
                          <div className="min-w-0">
                            <p className="text-sm font-black text-slate-900 truncate">{p.name}</p>
                            <p className="text-[10px] text-slate-400 font-bold uppercase">{p.id} • {p.category}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          <span className="text-xs font-black text-[#003d7a]">{formatCurrency(p.price)}</span>
                          <span className={`text-[10px] font-black px-2 py-1 rounded-md ${p.stock < 6 ? 'bg-red-50 text-red-500' : 'bg-emerald-50 text-emerald-600'}`}>
                            {p.stock} left
                          </span>
                          <button onClick={() => setEditingProduct(p)} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold">
                            Edit
                          </button>
                          <button onClick={() => handleDeleteProduct(p.id)} className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl text-xs font-bold">
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'reviews' && (
                <div className="space-y-4 animate-slide-up">
                  {reviews.length > 0 ? (
                    reviews.map((rev) => (
                      <div key={rev.id} className="bg-white p-6 rounded-[2rem] border border-slate-100 flex justify-between items-start gap-4">
                        <div>
                          <div className="flex items-center space-x-2 mb-1">
                            <span className="text-xs font-black text-slate-900">{rev.userName}</span>
                            <span className="text-[10px] font-bold text-slate-400 uppercase">on {rev.productName}</span>
                          </div>
                          <p className="text-sm text-slate-600 italic">"{rev.comment}"</p>
                        </div>
                        <button
                          onClick={() => handleDeleteReview(rev.productId, rev.id)}
                          className="text-xs font-black text-red-500 uppercase hover:bg-red-50 px-3 py-1.5 rounded-lg"
                        >
                          Delete
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
                      <p className="text-sm font-black text-slate-400 uppercase tracking-widest">No customer reviews yet</p>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'users' && (
                <div className="bg-white rounded-[2rem] overflow-x-auto border border-slate-100 animate-slide-up">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Customer</th>
                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Email</th>
                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Phone</th>
                        <th className="px-6 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Region</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {users.map((u) => (
                        <tr key={u.uid} className="hover:bg-slate-50">
                          <td className="px-6 py-4 text-xs font-black text-slate-900">{u.name}</td>
                          <td className="px-6 py-4 text-xs text-slate-500 font-bold">{u.email}</td>
                          <td className="px-6 py-4 text-xs text-slate-500 font-bold">{u.phone || '—'}</td>
                          <td className="px-6 py-4 text-xs text-slate-500 font-bold">{u.defaultRegion || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>

      {editingProduct && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="bg-white w-full max-w-lg rounded-[2.5rem] p-8 shadow-2xl animate-slide-up border border-slate-100 max-h-[90vh] overflow-y-auto">
            <h3 className="text-2xl font-black mb-6 text-slate-900">{editingProduct.id ? 'Edit' : 'Create'} Product</h3>
            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Display Name</label>
                  <input required className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold" value={editingProduct.name || ''} onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })} />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Price (TZS)</label>
                  <input type="number" required className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold" value={editingProduct.price || 0} onChange={(e) => setEditingProduct({ ...editingProduct, price: parseInt(e.target.value, 10) || 0 })} />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Stock</label>
                  <input type="number" required className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold" value={editingProduct.stock || 0} onChange={(e) => setEditingProduct({ ...editingProduct, stock: parseInt(e.target.value, 10) || 0 })} />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Category</label>
                  <select className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold" value={editingProduct.category || Category.SMARTPHONES} onChange={(e) => setEditingProduct({ ...editingProduct, category: e.target.value })}>
                    {Object.values(Category).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Brand</label>
                  <input className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold" value={editingProduct.brand || ''} onChange={(e) => setEditingProduct({ ...editingProduct, brand: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-1">Image URL (HTTPS)</label>
                  <input required className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-bold" value={editingProduct.image || ''} onChange={(e) => setEditingProduct({ ...editingProduct, image: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-[10px] font-black text-slate-400 uppercase">Marketing Copy</label>
                    <button
                      type="button"
                      onClick={handleGenerateCopy}
                      disabled={isGeneratingCopy || !editingProduct.name}
                      className="text-[10px] font-black uppercase text-[#00559c] hover:underline disabled:opacity-40"
                    >
                      {isGeneratingCopy ? 'Generating...' : '✨ Generate AI Copy'}
                    </button>
                  </div>
                  <textarea rows={3} required className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm font-medium resize-none" value={editingProduct.description || ''} onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })} />
                </div>
              </div>
              <div className="flex space-x-3 pt-4">
                <button type="submit" className="flex-1 bg-[#003d7a] text-white py-4 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-[#00559c]">
                  Save Product
                </button>
                <button type="button" onClick={() => setEditingProduct(null)} className="flex-1 bg-slate-100 text-slate-600 py-4 rounded-2xl font-black uppercase text-xs tracking-widest">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const NavButton: React.FC<{ active: boolean; onClick: () => void; icon: string; label: string }> = ({ active, onClick, icon, label }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center space-x-4 px-5 py-3.5 rounded-2xl text-sm font-bold transition-all ${
      active ? 'bg-[#003d7a] text-white shadow-lg' : 'text-slate-500 hover:bg-slate-100'
    }`}
  >
    <span className="text-lg leading-none">{icon}</span>
    <span className="tracking-tight">{label}</span>
  </button>
);

const StatCard: React.FC<{ label: string; value: string; color: string; sub: string }> = ({ label, value, color, sub }) => (
  <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100">
    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
    <p className={`text-2xl font-black ${color} truncate`}>{value}</p>
    <p className="text-[10px] font-bold text-slate-400 uppercase mt-1">{sub}</p>
  </div>
);
