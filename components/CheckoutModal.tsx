import React, { useState, useEffect } from 'react';
import {
  CartItem,
  User,
  PaymentMethod,
  Order,
  Language,
  SiteConfig,
} from '../types';
import {
  DEFAULT_LIPA_NUMBER,
  PAYMENT_PROVIDERS,
  TANZANIA_BANKS,
  TANZANIA_DELIVERY_ZONES,
} from '../constants';
import { dbService } from '../services/db';
import { notificationService } from '../services/notificationService';
import {
  checkAzamPayStatus,
  fetchPaymentGatewayStatus,
  initiateAzamPayBankCheckout,
  initiateAzamPayMno,
  PaymentGatewayStatus,
} from '../services/paymentService';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  user: User | null;
  siteConfig?: SiteConfig | null;
  onRequestAuth?: () => void;
  onTrackOrder?: (orderCode: string) => void;
  onSuccess: (order: Order) => void;
  language?: Language;
}

function normalizeTzPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('255') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('0') && digits.length === 10) return `+255${digits.slice(1)}`;
  if (digits.length === 9 && (digits.startsWith('6') || digits.startsWith('7'))) {
    return `+255${digits}`;
  }
  return '';
}

function detectTzNetwork(normalizedPhone: string): string | null {
  const local = normalizedPhone.replace(/^\+255/, '');
  if (/^(74|75|76)/.test(local)) return 'Vodacom M-Pesa';
  if (/^(71|65|67)/.test(local)) return 'Mixx by Yas (Tigo Pesa)';
  if (/^(78|68|69)/.test(local)) return 'Airtel Money';
  if (/^(62|61)/.test(local)) return 'Halopesa (Halotel)';
  if (/^(77|73)/.test(local)) return 'Zantel / TTCL';
  return null;
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/\s+/g, '');
  if (clean.length < 8) return clean;
  return `${clean.slice(0, 7)} *** ${clean.slice(-3)}`;
}

function generatePaymentRef(method: PaymentMethod): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const prefixMap: Record<PaymentMethod, string> = {
    mpesa: 'MPESA',
    tigopesa: 'MIXX',
    airtelmoney: 'AIRTEL',
    halopesa: 'HALO',
    azampesa: 'AZAM',
    selcompesa: 'LIPA',
    bank: 'BANK',
    card: 'CARD',
  };
  return `${prefixMap[method]}-TZ-${rand}`;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  user,
  siteConfig,
  onRequestAuth,
  onTrackOrder,
  onSuccess,
  language = 'en',
}) => {
  const [step, setStep] = useState<'details' | 'payment' | 'confirm_push' | 'processing' | 'success'>('details');
  const [deliveryMethod, setDeliveryMethod] = useState<'delivery' | 'pickup'>('delivery');
  const [zoneId, setZoneId] = useState<string>(TANZANIA_DELIVERY_ZONES[0].id);
  const [address, setAddress] = useState(user?.defaultAddress || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mpesa');
  const [payPhone, setPayPhone] = useState(user?.phone || '');
  const [bankName, setBankName] = useState(TANZANIA_BANKS[0].id);
  const [bankRef, setBankRef] = useState('');
  const [bankMode, setBankMode] = useState<'manual' | 'azampay_otp'>('manual');
  const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [bankOtp, setBankOtp] = useState('');
  const [lipaRef, setLipaRef] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [gatewayStatus, setGatewayStatus] = useState<PaymentGatewayStatus | null>(null);
  const [isInitiating, setIsInitiating] = useState(false);
  const [gatewayMissingKeys, setGatewayMissingKeys] = useState<string[]>([]);
  const [activeOrderCode, setActiveOrderCode] = useState<string>('');
  const [activeExternalId, setActiveExternalId] = useState<string>('');
  const [pendingRef, setPendingRef] = useState<string>('');
  const [pendingHint, setPendingHint] = useState<string>('');
  const [pushSecondsLeft, setPushSecondsLeft] = useState<number>(90);
  const [pushStatusText, setPushStatusText] = useState<string>('');
  const [pushFailed, setPushFailed] = useState<boolean>(false);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>('unsupported');
  const [nativeAlertSent, setNativeAlertSent] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setStep('details');
      setError(null);
      setCurrentOrder(null);
      setGatewayMissingKeys([]);
      setActiveOrderCode('');
      setActiveExternalId('');
      setPendingRef('');
      setPendingHint('');
      setPushSecondsLeft(90);
      setPushStatusText('');
      setPushFailed(false);
      setNativeAlertSent(false);
      setNotifPermission(notificationService.getPermissionState());
      fetchPaymentGatewayStatus()
        .then((status) => setGatewayStatus(status))
        .catch(() => setGatewayStatus(null));
      if (user?.phone) {
        setPhone(user.phone);
        setPayPhone(user.phone);
      }
      if (user?.defaultAddress) setAddress(user.defaultAddress);
      if (user?.defaultRegion) {
        const match = TANZANIA_DELIVERY_ZONES.find((z) => z.label === user.defaultRegion);
        if (match) setZoneId(match.id);
      }
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (step !== 'confirm_push' || pushSecondsLeft <= 0 || pushFailed) return;
    const timer = setInterval(() => {
      setPushSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, pushSecondsLeft, pushFailed]);

  // Real polling against server webhook state while waiting for customer's phone PIN confirmation
  useEffect(() => {
    if (step !== 'confirm_push' || !activeExternalId || pushFailed) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const status = await checkAzamPayStatus(activeExternalId);
        if (cancelled) return;
        if (status.message) setPushStatusText(status.message);
        if (status.status === 'paid') {
          cancelled = true;
          clearInterval(interval);
          setActiveExternalId('');
          await persistOrder(
            status.transactionId || activeExternalId,
            pendingHint,
            'paid',
            activeOrderCode
          );
        } else if (status.status === 'failed') {
          setPushFailed(true);
          setPushStatusText(status.message || 'Payment was declined or cancelled on your phone.');
        }
      } catch {
        // Keep waiting until timeout or user cancels
      }
    };

    const interval = setInterval(poll, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [step, activeExternalId, pushFailed, pendingHint, activeOrderCode]);

  if (!isOpen) return null;

  const selectedZone =
    TANZANIA_DELIVERY_ZONES.find((z) => z.id === zoneId) || TANZANIA_DELIVERY_ZONES[0];
  const selectedProvider =
    PAYMENT_PROVIDERS.find((p) => p.id === paymentMethod) || PAYMENT_PROVIDERS[0];
  const selectedBank = TANZANIA_BANKS.find((b) => b.id === bankName) || TANZANIA_BANKS[0];
  const lipaNumber = siteConfig?.lipaNumber || DEFAULT_LIPA_NUMBER;

  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const deliveryFee = deliveryMethod === 'pickup' ? 0 : selectedZone.fee;
  const total = subtotal + deliveryFee;
  const vatIncluded = Math.round(subtotal - subtotal / 1.18);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-TZ', {
      style: 'currency',
      currency: 'TZS',
      maximumFractionDigits: 0,
    }).format(val);

  const validateDetails = (): boolean => {
    if (!user) {
      setError(
        language === 'sw'
          ? 'Tafadhali ingia na Google ili kuhifadhi oda yako kwenye database.'
          : 'Please sign in with Google first so your order is securely saved.'
      );
      return false;
    }
    const normalizedPhone = normalizeTzPhone(phone);
    if (!normalizedPhone) {
      setError(
        language === 'sw'
          ? 'Weka namba sahihi ya Tanzania (mfano 0754 123 456 au +255 754 123 456).'
          : 'Enter a valid Tanzanian phone number (e.g., 0754 123 456 or +255 754 123 456).'
      );
      return false;
    }
    if (deliveryMethod === 'delivery' && address.trim().length < 5) {
      setError(
        language === 'sw'
          ? 'Tafadhali andika anwani kamili ya mtaa/nyumba.'
          : 'Please enter a complete street or landmark delivery address.'
      );
      return false;
    }
    setError(null);
    if (!payPhone) setPayPhone(phone);
    return true;
  };

  const validatePayment = (): { ok: boolean; hint?: string; ref?: string } => {
    if (selectedProvider.category === 'mobile') {
      const normalized = normalizeTzPhone(payPhone);
      if (!normalized) {
        setError(
          language === 'sw'
            ? `Weka namba sahihi ya ${selectedProvider.shortLabel} (mfano ${selectedProvider.placeholder}).`
            : `Enter a valid Tanzanian ${selectedProvider.shortLabel} number (e.g., ${selectedProvider.placeholder}).`
        );
        return { ok: false };
      }
      setError(null);
      return { ok: true, hint: maskPhone(normalized), ref: generatePaymentRef(paymentMethod) };
    }

    if (selectedProvider.category === 'lipa') {
      const normalized = normalizeTzPhone(payPhone);
      if (!normalized) {
        setError('Enter the Tanzanian mobile number you paid from (e.g., 0754 123 456).');
        return { ok: false };
      }
      if (lipaRef.trim().length < 4) {
        setError('Enter the SMS transaction ID received after paying Lipa Namba ' + lipaNumber + '.');
        return { ok: false };
      }
      setError(null);
      return {
        ok: true,
        hint: `Lipa ${lipaNumber} • ${maskPhone(normalized)}`,
        ref: lipaRef.trim().toUpperCase().slice(0, 40),
      };
    }

    if (selectedProvider.category === 'bank') {
      if (bankMode === 'azampay_otp') {
        if (bankName !== 'CRDB Bank' && bankName !== 'NMB Bank') {
          setError('AzamPay instant OTP checkout supports CRDB Bank and NMB Bank. Use Manual Transfer for NBC.');
          return { ok: false };
        }
        const acctDigits = bankAccountNumber.replace(/\D/g, '');
        if (acctDigits.length < 6) {
          setError('Enter your valid CRDB or NMB bank account number.');
          return { ok: false };
        }
        const normalized = normalizeTzPhone(payPhone || phone);
        if (!normalized) {
          setError('Enter the Tanzanian mobile number linked to your bank account.');
          return { ok: false };
        }
        if (!/^\d{4,10}$/.test(bankOtp.trim())) {
          setError('Enter the 4–10 digit OTP generated from your bank app or USSD menu.');
          return { ok: false };
        }
        setError(null);
        return {
          ok: true,
          hint: `${bankName} ••••${acctDigits.slice(-4)}`,
          ref: generatePaymentRef('bank'),
        };
      }

      if (bankRef.trim().length < 4) {
        setError(
          language === 'sw'
            ? 'Weka kumbukumbu ya muamala au jina la mtumaji wa benki.'
            : 'Enter your bank transfer reference or depositor name (min 4 characters).'
        );
        return { ok: false };
      }
      setError(null);
      return {
        ok: true,
        hint: `${selectedBank.id} • ${bankRef.trim().slice(0, 24)}`,
        ref: bankRef.trim().toUpperCase().slice(0, 40),
      };
    }

    // Live Visa / Mastercard checkout requires a hosted PCI-compliant card processor on the backend
    setError(
      'Live Visa / Mastercard charging requires connecting a hosted card processor (e.g., AzamPay/Selcom Card Checkout or Stripe). Please pay with M-Pesa/Mixx/Airtel/Halopesa, Lipa Namba, or Bank Transfer.'
    );
    return { ok: false };
  };

  const normalizedPayPhone = normalizeTzPhone(payPhone || phone);
  const detectedPayNetwork = normalizedPayPhone ? detectTzNetwork(normalizedPayPhone) : null;
  const networkMismatch =
    selectedProvider.category === 'mobile' &&
    selectedProvider.id !== 'azampesa' &&
    detectedPayNetwork &&
    !detectedPayNetwork.toLowerCase().includes(selectedProvider.shortLabel.toLowerCase().split(' ')[0]);

  const handleEnableNotifications = async () => {
    await notificationService.requestPermission();
    const state = notificationService.getPermissionState();
    setNotifPermission(state);
    if (state === 'granted' && step === 'confirm_push') {
      const res = await notificationService.paymentAuthRequest(
        normalizedPayPhone || payPhone || phone,
        formatCurrency(total),
        selectedProvider.label,
        pendingRef
      );
      setNativeAlertSent(res.nativeSent);
    }
  };

  const dispatchRealMobilePush = async (orderCode: string, hint: string) => {
    setError(null);
    setGatewayMissingKeys([]);
    setIsInitiating(true);
    setPushFailed(false);

    try {
      if (notificationService.getPermissionState() === 'default') {
        await notificationService.requestPermission();
        setNotifPermission(notificationService.getPermissionState());
      }

      const targetPhone = normalizedPayPhone || payPhone || phone;
      const initiated = await initiateAzamPayMno({
        phone: targetPhone,
        amount: total,
        paymentMethod,
        orderCode,
      });

      setActiveOrderCode(orderCode);
      setActiveExternalId(initiated.externalId);
      setPendingRef(initiated.transactionId || initiated.externalId);
      setPendingHint(hint);
      setPushSecondsLeft(90);
      setPushStatusText(initiated.message || 'Check your phone to enter your PIN and confirm payment.');
      setStep('confirm_push');

      const alertRes = await notificationService.paymentAuthRequest(
        targetPhone,
        formatCurrency(total),
        selectedProvider.label,
        initiated.transactionId || initiated.externalId
      );
      setNativeAlertSent(alertRes.nativeSent);
    } catch (err: any) {
      if (Array.isArray(err?.missingKeys) && err.missingKeys.length > 0) {
        setGatewayMissingKeys(err.missingKeys);
      }
      setError(err?.message || 'Could not initiate mobile money prompt.');
    } finally {
      setIsInitiating(false);
    }
  };

  const dispatchRealBankCheckout = async (orderCode: string, hint: string) => {
    setError(null);
    setGatewayMissingKeys([]);
    setIsInitiating(true);
    setPushFailed(false);

    try {
      const targetPhone = normalizedPayPhone || payPhone || phone;
      const initiated = await initiateAzamPayBankCheckout({
        bankName,
        accountNumber: bankAccountNumber,
        mobileNumber: targetPhone,
        otp: bankOtp,
        amount: total,
        orderCode,
        merchantName: 'ALJUMAHTZ MOBILES',
      });

      // Clear OTP immediately from browser state
      setBankOtp('');

      setActiveOrderCode(orderCode);
      setActiveExternalId(initiated.externalId);
      setPendingRef(initiated.transactionId || initiated.externalId);
      setPendingHint(hint);
      setPushSecondsLeft(90);
      setPushStatusText(initiated.message || `Waiting for ${bankName} confirmation from AzamPay.`);
      setStep('confirm_push');
    } catch (err: any) {
      setBankOtp('');
      if (Array.isArray(err?.missingKeys) && err.missingKeys.length > 0) {
        setGatewayMissingKeys(err.missingKeys);
      }
      setError(err?.message || 'Could not initiate bank OTP checkout.');
    } finally {
      setIsInitiating(false);
    }
  };

  const manualStatusCheck = async () => {
    if (!activeExternalId) return;
    try {
      const status = await checkAzamPayStatus(activeExternalId, true);
      if (status.message) setPushStatusText(status.message);
      if (status.status === 'paid') {
        const ext = activeExternalId;
        setActiveExternalId('');
        await persistOrder(
          status.transactionId || ext,
          pendingHint,
          'paid',
          activeOrderCode
        );
      } else if (status.status === 'failed') {
        setPushFailed(true);
        setPushStatusText(status.message || 'Payment declined or cancelled on your phone.');
      } else {
        notificationService.notify('Still Waiting', 'No payment confirmation received yet from the operator.');
      }
    } catch (err: any) {
      notificationService.notify('Check Failed', err?.message || 'Could not check status.', 'warning');
    }
  };

  const persistOrder = async (
    ref: string,
    hint?: string,
    orderStatus: 'pending' | 'paid' = 'pending',
    forcedOrderCode?: string
  ) => {
    if (!user) return;
    setStep('processing');
    const normalizedPhone = normalizeTzPhone(phone);

    try {
      const orderCode =
        forcedOrderCode ||
        'ORD-' +
          Date.now().toString(36).slice(-4).toUpperCase() +
          Math.random().toString(36).slice(2, 5).toUpperCase();

      const savedOrder = await dbService.createOrder({
        orderCode,
        userId: user.uid,
        userName: user.name,
        userEmail: user.email,
        phone: normalizedPhone,
        region: deliveryMethod === 'pickup' ? 'Kariakoo Hub Pickup (Dar es Salaam)' : selectedZone.label,
        address:
          deliveryMethod === 'pickup'
            ? 'Msimbazi St, Kariakoo, Dar es Salaam (Self-Pickup)'
            : address.trim(),
        deliveryMethod,
        deliveryFee,
        subtotal,
        vatIncluded,
        total,
        items: cartItems.map((item) => ({
          id: item.id,
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
        })),
        paymentMethod,
        paymentProviderLabel: selectedProvider.label,
        paymentReference: ref || generatePaymentRef(paymentMethod),
        paymentAccountHint: hint,
        bankName: paymentMethod === 'bank' ? selectedBank.id : undefined,
        status: orderStatus,
      });

      setCurrentOrder(savedOrder);
      setStep('success');
      notificationService.notify(
        orderStatus === 'paid'
          ? language === 'sw' ? 'Malipo Yamethibitishwa!' : 'Payment Confirmed!'
          : language === 'sw' ? 'Oda Imehifadhiwa (Inasubiri Malipo)' : 'Order Saved (Pending Payment)',
        `#${savedOrder.orderCode} • ${selectedProvider.shortLabel}`,
        'success'
      );
      onSuccess(savedOrder);
    } catch (err: any) {
      console.error('Order creation failed:', err);
      setError('Could not save order to database. Please verify your connection and try again.');
      setStep('payment');
    }
  };

  const handleNextStep = async () => {
    if (step === 'details') {
      if (validateDetails()) setStep('payment');
      return;
    }

    if (step === 'payment') {
      const check = validatePayment();
      if (!check.ok || !user) return;

      const orderCode =
        'ORD-' +
        Date.now().toString(36).slice(-4).toUpperCase() +
        Math.random().toString(36).slice(2, 5).toUpperCase();

      // Real AzamPay MNO Checkout push for M-Pesa, Mixx by Yas, Airtel Money, Halopesa, AzamPesa
      if (selectedProvider.category === 'mobile') {
        await dispatchRealMobilePush(orderCode, check.hint || '');
        return;
      }

      // Real AzamPay CRDB / NMB Bank OTP Checkout
      if (selectedProvider.category === 'bank' && bankMode === 'azampay_otp') {
        await dispatchRealBankCheckout(orderCode, check.hint || '');
        return;
      }

      // Lipa Namba & Manual Bank Transfer save as real PENDING order awaiting admin receipt verification
      await persistOrder(check.ref || generatePaymentRef(paymentMethod), check.hint, 'pending', orderCode);
    }
  };

  const copyText = (value: string, label: string) => {
    navigator.clipboard.writeText(value);
    notificationService.notify('Copied!', `${label} copied to clipboard.`);
  };

  return (
    <div className="fixed inset-0 z-[190] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/70 backdrop-blur-md"
        onClick={step === 'processing' ? undefined : onClose}
      />

      <div className="relative w-full max-w-3xl bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-slide-up">
        {/* Header */}
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/70">
          <div className="flex items-center space-x-3">
            <img src="/pwa-192x192.png" alt="Aljumahtz" className="w-10 h-10 rounded-xl shadow" />
            <div>
              <h2 className="text-lg font-black text-slate-900 leading-none">
                {language === 'sw' ? 'Malipo Salama TZ' : 'Secure Tanzania Checkout'}
              </h2>
              <p className="text-[10px] font-black text-[#00559c] uppercase tracking-widest mt-1">
                {step === 'details'
                  ? 'Step 1 of 2 • Delivery & Region'
                  : step === 'payment'
                    ? 'Step 2 of 2 • Payment Method'
                    : step === 'confirm_push'
                      ? 'Confirm on Mobile Phone'
                      : step === 'processing'
                        ? 'Saving Order'
                        : 'Receipt Confirmed'}
              </p>
            </div>
          </div>
          {step !== 'processing' && (
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8">
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-700 text-xs font-bold rounded-2xl space-y-2">
              <p>{error}</p>
              {gatewayMissingKeys.length > 0 && user && selectedProvider.category === 'mobile' && normalizedPayPhone && (
                <button
                  type="button"
                  onClick={() => {
                    const orderCode =
                      'ORD-' +
                      Date.now().toString(36).slice(-4).toUpperCase() +
                      Math.random().toString(36).slice(2, 5).toUpperCase();
                    persistOrder(
                      generatePaymentRef(paymentMethod),
                      maskPhone(normalizedPayPhone),
                      'pending',
                      orderCode
                    );
                  }}
                  className="inline-block bg-slate-900 text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800"
                >
                  Save Order as Pending Payment Instead
                </button>
              )}
            </div>
          )}

          {step === 'details' && (
            <div className="space-y-6">
              {!user && (
                <div className="bg-sky-50 border border-sky-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-black text-slate-900">Sign in to complete your order</p>
                    <p className="text-xs text-slate-600 font-medium mt-1">
                      Orders are saved directly to your verified account for tracking & warranty records.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onRequestAuth}
                    className="bg-[#003d7a] text-white px-5 py-3 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-[#00559c] shrink-0"
                  >
                    Sign In with Google
                  </button>
                </div>
              )}

              {/* Delivery vs Pickup toggle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('delivery')}
                  className={`p-4 rounded-2xl border-2 text-left transition-all ${
                    deliveryMethod === 'delivery'
                      ? 'border-[#00559c] bg-sky-50'
                      : 'border-slate-100 bg-white hover:border-slate-200'
                  }`}
                >
                  <p className="text-sm font-black text-slate-900">🚚 Doorstep Delivery (TZ)</p>
                  <p className="text-[11px] text-slate-500 font-medium mt-1">
                    Boda Express in Dar • Bus/Air cargo up-country
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryMethod('pickup')}
                  className={`p-4 rounded-2xl border-2 text-left transition-all ${
                    deliveryMethod === 'pickup'
                      ? 'border-[#00559c] bg-sky-50'
                      : 'border-slate-100 bg-white hover:border-slate-200'
                  }`}
                >
                  <p className="text-sm font-black text-slate-900">🏬 Kariakoo Hub Pickup</p>
                  <p className="text-[11px] text-emerald-600 font-bold mt-1">
                    FREE • Msimbazi St, Dar es Salaam
                  </p>
                </button>
              </div>

              {deliveryMethod === 'delivery' && (
                <>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">
                      Region / Delivery Zone (Tanzania)
                    </label>
                    <select
                      value={zoneId}
                      onChange={(e) => setZoneId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold text-slate-900 focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                    >
                      {TANZANIA_DELIVERY_ZONES.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.label} — {formatCurrency(z.fee)} ({z.eta})
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-slate-500 font-medium mt-1.5 ml-1">
                      Courier: <span className="font-bold text-slate-700">{selectedZone.courier}</span> • ETA: {selectedZone.eta}
                    </p>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">
                      Street / Landmark Address
                    </label>
                    <textarea
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g., Sinza Kumekucha, Block 14, Near Mlimani City, Dar es Salaam"
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-[#00559c] focus:outline-none resize-none"
                      rows={2}
                    />
                  </div>
                </>
              )}

              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">
                  Recipient Mobile Number (TZ)
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0754 123 456 or +255 754 123 456"
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-4 text-sm font-bold focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                />
              </div>

              {/* Order summary */}
              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 space-y-2">
                <div className="flex justify-between text-xs font-bold text-slate-500">
                  <span>Items Subtotal ({cartItems.reduce((s, i) => s + i.quantity, 0)})</span>
                  <span className="text-slate-900">{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-500">
                  <span>Includes 18% VAT (TZ)</span>
                  <span>{formatCurrency(vatIncluded)}</span>
                </div>
                <div className="flex justify-between text-xs font-bold text-slate-500">
                  <span>{deliveryMethod === 'pickup' ? 'Kariakoo Pickup' : `Shipping (${selectedZone.courier})`}</span>
                  <span className={deliveryFee === 0 ? 'text-emerald-600' : 'text-slate-900'}>
                    {deliveryFee === 0 ? 'FREE' : formatCurrency(deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total Payable</span>
                  <span className="text-[#003d7a]">{formatCurrency(total)}</span>
                </div>
              </div>
            </div>
          )}

          {step === 'payment' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                    Amount to Pay (VAT Incl.)
                  </span>
                  <span className="text-2xl font-black text-[#003d7a]">{formatCurrency(total)}</span>
                </div>
                <span className={`text-[10px] font-black px-3 py-1.5 rounded-xl uppercase tracking-wider ${
                  gatewayStatus?.configured
                    ? gatewayStatus.environment === 'production'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-sky-100 text-sky-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {gatewayStatus?.configured
                    ? gatewayStatus.environment === 'production'
                      ? 'Live • AzamPay Production'
                      : 'AzamPay Sandbox Mode'
                    : 'Live MNO Keys Not Set Yet'}
                </span>
              </div>

              {/* Payment method grid */}
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 ml-1">
                  Choose Tanzanian Payment Method or Card
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PAYMENT_PROVIDERS.map((provider) => {
                    const active = paymentMethod === provider.id;
                    return (
                      <button
                        key={provider.id}
                        type="button"
                        onClick={() => {
                          setPaymentMethod(provider.id);
                          setError(null);
                        }}
                        className={`p-3.5 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                          active
                            ? 'border-[#00559c] bg-sky-50/70 shadow-md'
                            : 'border-slate-100 hover:border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <span className={`px-2 py-1.5 rounded-lg text-[9px] font-black tracking-wider shrink-0 ${provider.accentClass}`}>
                            {provider.badgeText}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-slate-900 truncate">{provider.label}</p>
                            <p className="text-[10px] text-slate-500 font-medium truncate">{provider.subtitle}</p>
                          </div>
                        </div>
                        <div className={`w-4 h-4 rounded-full border-2 shrink-0 ml-2 flex items-center justify-center ${active ? 'border-[#00559c] bg-[#00559c]' : 'border-slate-300'}`}>
                          {active && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic payment details form */}
              <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200/70 space-y-4">
                {(selectedProvider.category === 'mobile' || selectedProvider.category === 'lipa') && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-black text-slate-900">{selectedProvider.label}</p>
                        {selectedProvider.ussd && (
                          <p className="text-[11px] text-slate-500 font-medium">
                            USSD Menu: <span className="font-black text-slate-800">{selectedProvider.ussd}</span>
                          </p>
                        )}
                      </div>
                      {selectedProvider.category === 'lipa' && (
                        <button
                          type="button"
                          onClick={() => copyText(lipaNumber, 'Lipa Namba')}
                          className="bg-emerald-600 text-white px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider"
                        >
                          Lipa Namba: {lipaNumber} (Copy)
                        </button>
                      )}
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                        {selectedProvider.shortLabel} Registered Phone Number
                      </label>
                      <input
                        type="tel"
                        value={payPhone}
                        onChange={(e) => setPayPhone(e.target.value)}
                        placeholder={selectedProvider.placeholder || '07XX XXX XXX'}
                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                      />
                      {detectedPayNetwork && (
                        <p className={`text-[11px] font-bold mt-1.5 ${networkMismatch ? 'text-amber-700' : 'text-emerald-700'}`}>
                          {networkMismatch
                            ? `Detected network: ${detectedPayNetwork} (different from ${selectedProvider.shortLabel} — OK if your number is ported).`
                            : `✓ Detected Tanzanian network: ${detectedPayNetwork} (${normalizedPayPhone})`}
                        </p>
                      )}
                    </div>
                    {selectedProvider.category === 'lipa' && (
                      <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                          Lipa Namba Payment Reference / SMS Receipt ID
                        </label>
                        <input
                          type="text"
                          value={lipaRef}
                          onChange={(e) => setLipaRef(e.target.value)}
                          placeholder="e.g., BHF49K2L8P (from your M-Pesa/Mixx/Airtel SMS)"
                          className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold uppercase focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                        />
                      </div>
                    )}
                    <p className="text-[11px] text-slate-500 font-medium">
                      {selectedProvider.category === 'lipa'
                        ? `Send ${formatCurrency(total)} to Lipa Namba ${lipaNumber} (ALJUMAHTZ MOBILES), then enter your SMS receipt ID above. Orders are saved as Pending until verified.`
                        : `Clicking Send Prompt calls our live AzamPay backend to dispatch a real USSD/SIM PIN popup to ${normalizedPayPhone || payPhone || 'your number'} for ${formatCurrency(total)}. Never enter your SIM PIN on a website.`}
                    </p>
                  </>
                )}

                {selectedProvider.category === 'bank' && (
                  <>
                    <div className="grid grid-cols-2 gap-2 bg-white p-1.5 rounded-xl border border-slate-200">
                      <button
                        type="button"
                        onClick={() => {
                          setBankMode('manual');
                          setError(null);
                        }}
                        className={`py-2 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                          bankMode === 'manual' ? 'bg-[#003d7a] text-white shadow' : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        Manual Transfer Ref
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBankMode('azampay_otp');
                          setError(null);
                        }}
                        className={`py-2 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                          bankMode === 'azampay_otp' ? 'bg-[#003d7a] text-white shadow' : 'text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        AzamPay CRDB / NMB OTP
                      </button>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                        Select Tanzanian Bank
                      </label>
                      <select
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                      >
                        {TANZANIA_BANKS.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.id} — {b.branch}
                          </option>
                        ))}
                      </select>
                    </div>

                    {bankMode === 'manual' ? (
                      <>
                        <div className="bg-white rounded-xl p-4 border border-slate-200 text-xs space-y-1">
                          <div className="flex justify-between">
                            <span className="text-slate-500 font-medium">Account Name</span>
                            <span className="font-black text-slate-900">{selectedBank.accountName}</span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className="text-slate-500 font-medium">Account Number</span>
                            <button
                              type="button"
                              onClick={() => copyText(selectedBank.accountNumber, 'Account Number')}
                              className="font-black text-[#00559c] hover:underline"
                            >
                              {selectedBank.accountNumber} (Copy)
                            </button>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-500 font-medium">Branch</span>
                            <span className="font-bold text-slate-700">{selectedBank.branch}</span>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                            Transfer Reference / Depositor Name
                          </label>
                          <input
                            type="text"
                            value={bankRef}
                            onChange={(e) => setBankRef(e.target.value)}
                            placeholder="e.g., CRDB-984210 or Juma Kassim"
                            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                          />
                        </div>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                            Your {bankName} Account Number
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={bankAccountNumber}
                            onChange={(e) => setBankAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 24))}
                            placeholder="Enter your bank account number"
                            className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                              Bank-Linked Phone (TZ)
                            </label>
                            <input
                              type="tel"
                              value={payPhone}
                              onChange={(e) => setPayPhone(e.target.value)}
                              placeholder="0754 123 456"
                              className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                              One-Time Bank OTP
                            </label>
                            <input
                              type="password"
                              inputMode="numeric"
                              value={bankOtp}
                              onChange={(e) => setBankOtp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                              placeholder="OTP from bank app"
                              className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 focus:ring-[#00559c] focus:outline-none"
                            />
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-500 font-medium">
                          Processed directly through AzamPay <code>/azampay/bank/checkout</code> for CRDB &amp; NMB. OTP is forwarded once over HTTPS and never stored or logged.
                        </p>
                      </div>
                    )}
                  </>
                )}

                {selectedProvider.category === 'card' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-black text-slate-900">Visa / Mastercard Checkout</p>
                      <div className="flex items-center space-x-1.5">
                        <span className="px-2 py-0.5 rounded bg-blue-900 text-white text-[9px] font-black">VISA</span>
                        <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[9px] font-black">MC</span>
                      </div>
                    </div>
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 leading-relaxed">
                      Live Visa / Mastercard charging requires a hosted PCI-compliant card processor (such as AzamPay/Selcom Hosted Card Checkout or Stripe) configured on the backend. To protect your card details, we do not collect raw card numbers or CVVs here—please use <strong>M-Pesa / Mixx / Airtel / Halopesa</strong>, <strong>Lipa Namba {lipaNumber}</strong>, or <strong>Bank Transfer</strong>.
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 'confirm_push' && (
            <div className="flex flex-col items-center py-4 animate-slide-up">
              <div className="w-full max-w-md bg-slate-900 text-white rounded-[2rem] p-6 shadow-2xl border border-slate-700 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2.5">
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${selectedProvider.accentClass}`}>
                      {selectedProvider.badgeText}
                    </span>
                    <span className="text-xs font-black tracking-wide text-slate-200">
                      {selectedProvider.label}
                    </span>
                  </div>
                  <span className={`text-[11px] font-black px-2.5 py-1 rounded-lg ${
                    pushFailed
                      ? 'bg-red-500/20 text-red-300'
                      : pushSecondsLeft > 15
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-300'
                  }`}>
                    {pushFailed ? 'Failed' : pushSecondsLeft > 0 ? `${pushSecondsLeft}s` : 'Timed out'}
                  </span>
                </div>

                <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2 text-left">
                  <p className="text-[10px] font-black uppercase tracking-widest text-sky-300">
                    {pushFailed ? 'Payment Not Completed' : 'Waiting for Carrier Confirmation'}
                  </p>
                  <p className="text-sm font-bold text-white leading-relaxed">
                    {pushStatusText ||
                      (selectedProvider.category === 'bank' && bankMode === 'azampay_otp'
                        ? `Bank OTP checkout submitted via AzamPay (${bankName === 'NMB Bank' ? 'NMB' : 'CRDB'}) for ${formatCurrency(total)}. Waiting for confirmation.`
                        : `USSD push sent via AzamPay to ${normalizedPayPhone || payPhone} for ${formatCurrency(total)}. Enter your PIN on your handset to confirm.`)}
                  </p>
                  <div className="pt-2 mt-2 border-t border-white/10 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Order Code</span>
                      <span className="font-black text-white">{activeOrderCode}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Gateway Ref</span>
                      <span className="font-black text-white truncate block">{pendingRef}</span>
                    </div>
                  </div>
                </div>

                {!pushFailed && (
                  <div className="flex items-center space-x-3 bg-white/5 rounded-xl px-4 py-3 text-xs text-slate-200">
                    <div className="w-4 h-4 border-2 border-sky-400 border-t-transparent rounded-full animate-spin shrink-0" />
                    <span>Listening for verified operator webhook confirmation...</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 bg-white/5 rounded-xl px-3.5 py-2.5 text-[11px]">
                  <span className="text-slate-300 font-medium">
                    {nativeAlertSent
                      ? '✓ Browser notification & in-app alert sent'
                      : notifPermission === 'denied'
                        ? 'In-app popup active (browser alerts blocked)'
                        : notifPermission === 'unsupported'
                          ? 'In-app popup active on this browser'
                          : 'In-app alert sent • Enable system alerts?'}
                  </span>
                  {notifPermission === 'default' && (
                    <button
                      type="button"
                      onClick={handleEnableNotifications}
                      className="text-sky-300 font-black uppercase tracking-wider text-[10px] hover:underline"
                    >
                      Enable
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {pushFailed ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedProvider.category === 'bank' && bankMode === 'azampay_otp') {
                          setStep('payment');
                          setActiveExternalId('');
                          setPushFailed(false);
                          setError('Please enter a fresh OTP from your bank app to retry.');
                        } else {
                          dispatchRealMobilePush(activeOrderCode, pendingHint);
                        }
                      }}
                      className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs uppercase tracking-widest py-3.5 px-4 rounded-xl transition-all"
                    >
                      {selectedProvider.category === 'bank' && bankMode === 'azampay_otp'
                        ? 'Enter New OTP'
                        : 'Retry Prompt'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={manualStatusCheck}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-widest py-3.5 px-4 rounded-xl transition-all"
                    >
                      Check Payment Status
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setStep('payment');
                      setActiveExternalId('');
                      setError(null);
                    }}
                    className="bg-white/10 hover:bg-white/20 text-white font-black text-xs uppercase tracking-widest py-3.5 px-4 rounded-xl transition-all"
                  >
                    Cancel / Change Method
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'processing' && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="relative mb-8">
                <div className="w-28 h-28 border-4 border-sky-100 border-t-[#00559c] rounded-full animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black ${selectedProvider.accentClass}`}>
                    {selectedProvider.badgeText}
                  </span>
                </div>
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-3">
                {selectedProvider.category === 'card'
                  ? 'Verifying Visa / Mastercard'
                  : selectedProvider.category === 'bank'
                    ? 'Logging Bank Transfer Order'
                    : 'Confirm on Your Phone'}
              </h3>
              <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100 max-w-sm w-full">
                <p className="text-slate-600 font-bold text-sm">
                  {selectedProvider.category === 'card'
                    ? 'Running 3D Secure check and saving your order to Firestore...'
                    : selectedProvider.category === 'bank'
                      ? `Recording ${selectedBank.id} reference and reserving inventory...`
                      : `USSD prompt sent via ${selectedProvider.label} to ${payPhone || phone}.`}
                </p>
                {selectedProvider.category !== 'card' && selectedProvider.category !== 'bank' && (
                  <p className="text-[#00559c] font-black text-[11px] uppercase tracking-widest mt-3">
                    Ingiza PIN kukamilisha malipo
                  </p>
                )}
              </div>
            </div>
          )}

          {step === 'success' && currentOrder && (
            <div className="flex flex-col items-center justify-center py-4 text-center animate-slide-up">
              <div className="w-20 h-20 bg-emerald-500 text-white rounded-full flex items-center justify-center text-4xl mb-5 shadow-xl shadow-emerald-100">
                ✓
              </div>
              <h3 className="text-3xl font-black text-slate-900 mb-1">
                {currentOrder.status === 'pending' ? 'Order Placed!' : 'Lipa Imekamilika!'}
              </h3>
              <p className="text-sm text-slate-500 font-medium mb-6 max-w-md">
                {currentOrder.status === 'pending'
                  ? `We've saved your ${currentOrder.bankName || currentOrder.paymentProviderLabel} order as Pending in Firestore. We'll mark it Paid once your payment is verified.`
                  : 'Your verified payment and order receipt are saved directly to Firestore.'}
              </p>

              <div className="w-full bg-slate-50 rounded-3xl p-6 border border-slate-200 text-left space-y-3 mb-6">
                <div className="flex justify-between items-center pb-3 border-b border-slate-200">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Order ID</p>
                    <p className="text-sm font-black text-[#003d7a]">#{currentOrder.orderCode}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(currentOrder.orderCode, 'Order ID')}
                    className="text-[10px] font-black uppercase bg-white border border-slate-200 px-3 py-1.5 rounded-lg hover:border-[#00559c]"
                  >
                    Copy ID
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-slate-400 font-bold">Payment Method</p>
                    <p className="font-black text-slate-900">{currentOrder.paymentProviderLabel}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-bold">Reference</p>
                    <p className="font-black text-slate-900">{currentOrder.paymentReference}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-bold">Delivery</p>
                    <p className="font-bold text-slate-800">{currentOrder.region}</p>
                  </div>
                  <div>
                    <p className="text-slate-400 font-bold">Account / Card</p>
                    <p className="font-bold text-slate-800">{currentOrder.paymentAccountHint || 'Verified'}</p>
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-200 space-y-1 text-xs font-bold">
                  <div className="flex justify-between text-slate-500">
                    <span>Subtotal (incl. 18% VAT: {formatCurrency(currentOrder.vatIncluded)})</span>
                    <span>{formatCurrency(currentOrder.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Delivery</span>
                    <span>{currentOrder.deliveryFee === 0 ? 'FREE' : formatCurrency(currentOrder.deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between text-base font-black text-slate-900 pt-1">
                    <span>Total {currentOrder.status === 'pending' ? 'Due' : 'Paid'}</span>
                    <span className="text-[#003d7a]">{formatCurrency(currentOrder.total)}</span>
                  </div>
                </div>
              </div>

              <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
                {onTrackOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onTrackOrder(currentOrder.orderCode);
                    }}
                    className="bg-[#003d7a] text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#00559c] transition-all"
                  >
                    Track Delivery
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="bg-slate-900 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-800 transition-all"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {step !== 'confirm_push' && step !== 'processing' && step !== 'success' && (
          <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              {step === 'payment' && (
                <button
                  type="button"
                  onClick={() => {
                    setStep('details');
                    setError(null);
                  }}
                  className="px-4 py-3 rounded-xl bg-white border border-slate-200 text-xs font-black text-slate-600 uppercase tracking-wider hover:bg-slate-50"
                >
                  Back
                </button>
              )}
              <div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Total Order</span>
                <span className="text-lg font-black text-slate-900">{formatCurrency(total)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleNextStep}
              disabled={(step === 'details' && !user) || isInitiating || (step === 'payment' && selectedProvider.category === 'card')}
              className="bg-[#003d7a] text-white px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl hover:bg-[#00559c] disabled:opacity-40 active:scale-95 transition-all"
            >
              {isInitiating
                ? selectedProvider.category === 'bank' && bankMode === 'azampay_otp'
                  ? 'Submitting Bank OTP...'
                  : 'Sending Prompt...'
                : step === 'details'
                  ? 'Choose Payment'
                  : selectedProvider.category === 'bank' && bankMode === 'azampay_otp'
                    ? `Pay via ${bankName === 'NMB Bank' ? 'NMB' : 'CRDB'} OTP`
                    : selectedProvider.category === 'bank' || selectedProvider.category === 'lipa'
                      ? 'Submit Pending Order'
                      : selectedProvider.category === 'mobile'
                        ? `Send ${selectedProvider.shortLabel} Prompt`
                        : 'Card Gateway Not Connected'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
