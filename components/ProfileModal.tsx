import React, { useEffect, useState } from 'react';
import { Order, User } from '../types';
import { TANZANIA_DELIVERY_ZONES } from '../constants';
import { dbService } from '../services/db';
import { notificationService } from '../services/notificationService';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onUpdate: (updatedUser: User) => void;
  onTrackOrder?: (orderCode: string) => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdate,
  onTrackOrder,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'orders'>('profile');
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    defaultRegion: TANZANIA_DELIVERY_ZONES[0].label,
    defaultAddress: '',
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen && user) {
      setFormData({
        name: user.name || '',
        phone: user.phone || '',
        defaultRegion: user.defaultRegion || TANZANIA_DELIVERY_ZONES[0].label,
        defaultAddress: user.defaultAddress || '',
      });
      setIsEditing(false);
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (isOpen && user && activeTab === 'orders') {
      setIsLoadingOrders(true);
      dbService
        .getUserOrders(user.uid)
        .then(setOrders)
        .catch(() => setOrders([]))
        .finally(() => setIsLoadingOrders(false));
    }
  }, [isOpen, user, activeTab]);

  if (!isOpen || !user) return null;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      maximumFractionDigits: 0,
    }).format(val);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await dbService.updateUserProfile(user.uid, formData);
      onUpdate({ ...user, ...formData });
      setIsEditing(false);
      notificationService.notify('Profile Saved', 'Your delivery details were updated in Firestore.', 'success');
    } catch {
      notificationService.notify('Update Failed', 'Could not save profile changes.', 'warning');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-md" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-white rounded-[2.5rem] shadow-2xl overflow-hidden animate-slide-up border border-slate-100 max-h-[90vh] flex flex-col">
        <div className="h-2 bg-gradient-to-r from-[#001633] via-[#00559c] to-[#00c6ff] w-full shrink-0" />

        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-all"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="p-8 pb-4 text-center shrink-0">
          <div className="w-16 h-16 bg-[#003d7a] text-white rounded-[1.5rem] flex items-center justify-center text-2xl font-black mx-auto mb-3 shadow-lg">
            {user.name.charAt(0).toUpperCase()}
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">{user.name}</h2>
          <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mt-1">
            {user.isAdmin ? 'Store Administrator' : 'Aljumahtz Verified Member'}
          </p>

          <div className="flex bg-slate-100 p-1 rounded-2xl mt-6">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                activeTab === 'profile' ? 'bg-white text-[#003d7a] shadow-sm' : 'text-slate-500'
              }`}
            >
              Profile & Address
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                activeTab === 'orders' ? 'bg-white text-[#003d7a] shadow-sm' : 'text-slate-500'
              }`}
            >
              My Orders
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-8 pb-8">
          {activeTab === 'profile' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
                  Account Email
                </label>
                <div className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-400">
                  {user.email}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
                  Full Name
                </label>
                <input
                  type="text"
                  disabled={!isEditing}
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#00559c] disabled:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
                  Phone Number (TZ)
                </label>
                <input
                  type="tel"
                  disabled={!isEditing}
                  placeholder="+255 754 123 456"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#00559c] disabled:text-slate-600"
                />
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
                  Default Delivery Region
                </label>
                <select
                  disabled={!isEditing}
                  value={formData.defaultRegion}
                  onChange={(e) => setFormData({ ...formData, defaultRegion: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#00559c] disabled:text-slate-600"
                >
                  {TANZANIA_DELIVERY_ZONES.map((z) => (
                    <option key={z.id} value={z.label}>
                      {z.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">
                  Default Street Address
                </label>
                <textarea
                  disabled={!isEditing}
                  rows={2}
                  placeholder="e.g., Sinza Mori, Dar es Salaam"
                  value={formData.defaultAddress}
                  onChange={(e) => setFormData({ ...formData, defaultAddress: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#00559c] disabled:text-slate-600 resize-none"
                />
              </div>

              <div className="pt-3 flex gap-3">
                {isEditing ? (
                  <>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="flex-1 bg-[#003d7a] text-white py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#00559c] disabled:opacity-60"
                    >
                      {isSaving ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="flex-1 bg-slate-100 text-slate-600 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="w-full bg-slate-900 text-white py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#003d7a] transition-all"
                  >
                    Edit Profile
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {isLoadingOrders ? (
                <p className="text-center py-10 text-xs font-bold text-slate-400 uppercase tracking-widest">
                  Loading orders from Firestore...
                </p>
              ) : orders.length > 0 ? (
                orders.map((order) => (
                  <div key={order.orderCode} className="bg-slate-50 rounded-2xl p-4 border border-slate-100 space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-xs font-black text-[#003d7a]">#{order.orderCode}</p>
                        <p className="text-[11px] font-bold text-slate-500">
                          {order.paymentProviderLabel} • {order.items.length} item(s)
                        </p>
                      </div>
                      <span
                        className={`text-[9px] font-black uppercase px-2.5 py-1 rounded-lg ${
                          order.status === 'delivered'
                            ? 'bg-emerald-100 text-emerald-700'
                            : order.status === 'shipped'
                              ? 'bg-sky-100 text-sky-700'
                              : order.status === 'paid'
                                ? 'bg-indigo-100 text-indigo-700'
                                : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <div className="flex justify-between items-center pt-2 border-t border-slate-200/70">
                      <span className="text-sm font-black text-slate-900">{formatCurrency(order.total)}</span>
                      {onTrackOrder && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onTrackOrder(order.orderCode);
                          }}
                          className="text-[10px] font-black uppercase tracking-wider text-[#00559c] hover:underline"
                        >
                          Track Order →
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest">No orders yet</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
