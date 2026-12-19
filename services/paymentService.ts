import { auth } from './firebase';
import { PaymentMethod } from '../types';

export interface PaymentGatewayStatus {
  configured: boolean;
  provider: 'azampay';
  environment: 'sandbox' | 'production';
  supportedMnoMethods: PaymentMethod[];
  supportedBanks: string[];
  missingKeys: string[];
  callbackConfigured: boolean;
  callbackPath: string;
}

export interface InitiatePaymentResponse {
  externalId: string;
  transactionId?: string;
  status: 'pending';
  provider: string;
  environment: 'sandbox' | 'production';
  message: string;
}

export interface PaymentStatusResponse {
  externalId: string;
  status: 'pending' | 'paid' | 'failed';
  transactionId?: string;
  message?: string;
  updatedAt: string;
}

export interface AzamPayBackendTransaction {
  externalId: string;
  orderCode: string;
  channel: 'mno' | 'bank';
  provider: string;
  amount: number;
  currency: 'TZS';
  maskedAccount: string;
  status: 'pending' | 'paid' | 'failed';
  transactionId?: string;
  message?: string;
  createdAt: string;
  updatedAt: string;
  events: Array<{ at: string; source: string; status: string; note: string }>;
}

export interface AdminAzamPayLedgerResponse {
  configured: boolean;
  environment: 'sandbox' | 'production';
  callbackConfigured: boolean;
  missingKeys: string[];
  totalCount: number;
  transactions: AzamPayBackendTransaction[];
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google before initiating payment.');
  }
  const idToken = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

export async function fetchPaymentGatewayStatus(): Promise<PaymentGatewayStatus> {
  const res = await fetch('/api/payments/config');
  if (!res.ok) {
    throw new Error('Could not check payment gateway status.');
  }
  return res.json();
}

export async function initiateAzamPayMno(params: {
  phone: string;
  amount: number;
  paymentMethod: PaymentMethod;
  orderCode: string;
}): Promise<InitiatePaymentResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/payments/azampay/initiate', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || 'Could not initiate mobile money prompt.') as Error & {
      code?: string;
      status?: number;
      missingKeys?: string[];
    };
    err.code = data?.code;
    err.status = res.status;
    err.missingKeys = data?.missingKeys;
    throw err;
  }
  return data as InitiatePaymentResponse;
}

export async function initiateAzamPayBankCheckout(params: {
  bankName: string;
  accountNumber: string;
  mobileNumber: string;
  otp: string;
  amount: number;
  orderCode: string;
  merchantName?: string;
}): Promise<InitiatePaymentResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/payments/azampay/bank-checkout', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || 'Could not initiate bank checkout.') as Error & {
      code?: string;
      status?: number;
      missingKeys?: string[];
    };
    err.code = data?.code;
    err.status = res.status;
    err.missingKeys = data?.missingKeys;
    throw err;
  }
  return data as InitiatePaymentResponse;
}

export async function checkAzamPayStatus(
  externalId: string,
  reconcile = false
): Promise<PaymentStatusResponse> {
  const headers = await getAuthHeaders();
  const query = reconcile ? '?reconcile=1' : '';
  const res = await fetch(`/api/payments/azampay/status/${encodeURIComponent(externalId)}${query}`, {
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not check transaction status.');
  }
  return data as PaymentStatusResponse;
}

export async function fetchAzamPayPartners(): Promise<{
  environment: string;
  partners: unknown;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/payments/azampay/partners', { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not fetch AzamPay partners.');
  }
  return data;
}

export async function fetchAdminAzamPayTransactions(): Promise<AdminAzamPayLedgerResponse> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/payments/azampay/transactions', { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not load AzamPay backend ledger.');
  }
  return data as AdminAzamPayLedgerResponse;
}
