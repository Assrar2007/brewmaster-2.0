import { createHmac, timingSafeEqual } from 'node:crypto';
import { createServiceClient, json } from '../../server/supabase.js';

function validSignature(raw, provided, secret) {
  if (!provided) return false;
  const expected = createHmac('sha256', secret).update(raw).digest();
  let received;
  try { received = Buffer.from(provided, 'hex'); } catch { return false; }
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret || !process.env.SUPABASE_SECRET_KEY) return json({ error: 'Webhook is not configured.' }, 503);
    const raw = await request.text();
    if (!validSignature(raw, request.headers.get('x-razorpay-signature'), secret)) return json({ error: 'Invalid webhook signature.' }, 400);
    let event;
    try { event = JSON.parse(raw); } catch { return json({ error: 'Malformed webhook body.' }, 400); }
    if (event.event !== 'payment.captured') return json({ received: true });
    const payment = event.payload?.payment?.entity;
    if (!payment?.order_id || !payment?.id || payment.status !== 'captured') return json({ error: 'Payment event is incomplete.' }, 400);
    try {
      const service = createServiceClient();
      const { data: order, error } = await service.from('orders').select('id,store_id,total,payment_status')
        .eq('payment_gateway_order_id', payment.order_id).maybeSingle();
      if (error) return json({ error: 'Order lookup failed.' }, 500);
      if (!order) return json({ received: true });
      if (payment.currency !== 'INR' || payment.amount !== Math.round(Number(order.total) * 100)) return json({ error: 'Captured amount does not match the order.' }, 400);
      if (order.payment_status !== 'paid') {
        const { error: updateError } = await service.from('orders').update({ payment_status: 'paid', payment_gateway_payment_id: payment.id })
          .eq('id', order.id).eq('store_id', order.store_id).neq('payment_status', 'paid');
        if (updateError) return json({ error: 'Could not record captured payment.' }, 500);
      }
      return json({ received: true });
    } catch {
      return json({ error: 'Webhook processing failed.' }, 500);
    }
  },
};
