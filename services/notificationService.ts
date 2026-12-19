
import { AppNotification, NotificationType } from '../types';

type NotificationListener = (notification: AppNotification) => void;

class NotificationService {
  private listeners: Set<NotificationListener> = new Set();

  constructor() {
    this.requestPermission();
  }

  private isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      typeof window.Notification !== 'undefined'
    );
  }

  async requestPermission() {
    if (!this.isSupported()) return false;
    try {
      if (window.Notification.permission === 'granted') return true;
      if (window.Notification.permission !== 'denied') {
        const permission = await window.Notification.requestPermission();
        return permission === 'granted';
      }
    } catch {
      return false;
    }
    return false;
  }

  subscribe(listener: NotificationListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async notify(title: string, message: string, type: NotificationType = 'info') {
    const id = Math.random().toString(36).substr(2, 9);
    const notification: AppNotification = {
      id,
      title,
      message,
      type,
      timestamp: Date.now()
    };

    this.listeners.forEach(l => l(notification));

    if (this.isSupported() && window.Notification.permission === 'granted') {
      try {
        new window.Notification(`Aljumahtz: ${title}`, {
          body: message,
          icon: '/pwa-192x192.png',
        });
      } catch (e) {
        console.warn("Native notification failed", e);
      }
    }
  }

  isNotificationSupported(): boolean {
    return this.isSupported();
  }

  getPermissionState(): NotificationPermission | 'unsupported' {
    if (!this.isSupported()) return 'unsupported';
    return window.Notification.permission;
  }

  // Specialized payment authorization notification (safe: never collects PIN in browser)
  async paymentAuthRequest(
    phone: string,
    amount: string,
    providerLabel: string = 'Mobile Money',
    reference?: string
  ): Promise<{ nativeSent: boolean }> {
    const title = `${providerLabel} Payment Prompt`;
    const refPart = reference ? ` Ref: ${reference}.` : '';
    const message = `Prompt sent to ${phone} for ${amount} to ALJUMAHTZ MOBILES.${refPart} Open your phone to enter your PIN and confirm.`;

    // Trigger visible in-app UI notification above modals
    this.notify(title, message, 'info');

    // Trigger System Push Notification when supported & permitted
    if (this.isSupported() && window.Notification.permission === 'granted') {
      try {
        new window.Notification(`Aljumahtz: ${providerLabel}`, {
          body: `Confirm ${amount} on ${phone} for ALJUMAHTZ MOBILES.${refPart}`,
          icon: '/pwa-192x192.png',
          tag: 'payment-request',
          requireInteraction: true,
        });
        return { nativeSent: true };
      } catch (e) {
        console.warn("Failed to send system notification", e);
      }
    }
    return { nativeSent: false };
  }

  orderStatusUpdate(orderId: string, status: string) {
    const statusMap: Record<string, string> = {
      'paid': 'Payment Confirmed! ✅',
      'shipped': 'On its way! 🚚',
      'delivered': 'Arrived at your doorstep! 🏠'
    };
    const title = statusMap[status] || 'Order Update';
    this.notify(title, `Order ${orderId} is now ${status}.`, 'success');
  }

  promotionAlert(promo: string) {
    this.notify('New Deal Unlocked! 🔥', promo, 'promotion');
  }
}

export const notificationService = new NotificationService();
