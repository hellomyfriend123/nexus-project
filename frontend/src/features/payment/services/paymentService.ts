import { api } from '../../../services/api/client';


export interface PaymentResponse {
  id: string;
  orderId: string;
  paymentMethod: string;
  paymentReference?: string;
  amount: number;
  status: string;
  idempotencyKey: string;
  paidAt?: string;
  createdAt?: string;
}


export async function createOrderPayment(
  orderId: string,
  amount: number,
  paymentMethod: 'MOCK' | 'VNPAY' | 'COD' = 'MOCK'
): Promise<PaymentResponse> {
  const idempotencyKey =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return api<PaymentResponse>(`/api/v1/buyer/commerce/orders/${orderId}/payments`, { method: 'POST', body: JSON.stringify({ paymentMethod, amount, idempotencyKey }) });
}

export async function confirmPayment(
  paymentId: string,
  result: 'SUCCESS' | 'FAILED'
): Promise<PaymentResponse> {
  return api<PaymentResponse>(`/api/v1/buyer/commerce/payments/${paymentId}/confirm`, { method: 'POST', body: JSON.stringify({ result }) });
}
