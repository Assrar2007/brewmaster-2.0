import { createHmac, timingSafeEqual } from 'node:crypto';
import Razorpay from 'razorpay';
import { authenticate, createServiceClient, json, readJson } from '../../server/supabase.js';

function safeEqual(a, b) {
  const left = Buffer.from(a); const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    let auth;
    try { auth = await authenticate(request); }
    catch { return json({ error: 'Authentication service is unavailable.' }, 503); }
    if (auth.error) return json({ error: auth.error }, auth.status);
    const body = await readJson(request);
    const { storeId, orderId, razorpay_order_id: gatewayOrderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = body || {};
    if (![storeId, orderId, gatewayOrderId, paymentId, signature].every((value) => typeof value === 'string' && value.length < 256)) return json({ error: 'Payment verification details are incomplete.' }, 400);
    if (!process.env.RAZORPAY_KEY_SECRET || !process.env.SUPABASE_SECRET_KEY) return json({ error: 'Payment verification is not configured.' }, 503);
    const { data: order, error } = await auth.client.from('orders').select('id,store_id,total,payment_status,payment_gateway_order_id').eq('id', orderId).eq('store_id', storeId).maybeSingle();
    if (error || !order || order.payment_gateway_order_id !== gatewayOrderId) return json({ error: 'This payment does not match the shop order.' }, 403);
    const expected = createHmac('sha256', process.env.RAZORPAY_KEY_SECRET).update(`${gatewayOrderId}|${paymentId}`).digest('hex');
    if (!safeEqual(expected, signature)) return json({ error: 'Payment signature is invalid.' }, 400);
    try {
      const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
      const payment = await razorpay.payments.fetch(paymentId);
      if (payment.order_id !== gatewayOrderId || payment.amount !== Math.round(Number(order.total) * 100) || payment.currency !== 'INR') return json({ error: 'Payment amount or order does not match.' }, 400);
      if (payment.status !== 'captured') return json({ paid: false, message: 'Payment is still being confirmed.' }, 202);
      const service = createServiceClient();
      const { error: updateError } = await service.from('orders').update({ payment_status: 'paid', payment_gateway_payment_id: paymentId })
        .eq('id', order.id).eq('store_id', storeId).neq('payment_status', 'paid');
      if (updateError) return json({ error: 'Payment was captured but its order status could not be saved.' }, 500);
      return json({ paid: true, orderId: order.id });
    } catch {
      return json({ error: 'Payment status could not be confirmed with Razorpay.' }, 502);
    }
  },
};
