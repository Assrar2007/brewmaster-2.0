import Razorpay from 'razorpay';
import { authenticate, createServiceClient, json, readJson } from '../../server/supabase.js';

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    let auth;
    try { auth = await authenticate(request); }
    catch { return json({ error: 'Authentication service is unavailable.' }, 503); }
    if (auth.error) return json({ error: auth.error }, auth.status);
    const body = await readJson(request);
    const storeId = typeof body?.storeId === 'string' ? body.storeId : '';
    const orderId = typeof body?.orderId === 'string' ? body.orderId : '';
    if (!storeId || !orderId) return json({ error: 'Shop and order are required.' }, 400);
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) return json({ error: 'Razorpay is not configured.' }, 503);

    const { data: order, error } = await auth.client.from('orders')
      .select('id,store_id,total,status,payment_status,payment_gateway_order_id')
      .eq('id', orderId).eq('store_id', storeId).maybeSingle();
    if (error || !order) return json({ error: 'Order not found in this shop.' }, 404);
    if (order.status === 'Cancelled' || order.payment_status === 'paid') return json({ error: 'This order cannot be paid.' }, 409);
    if (order.payment_gateway_order_id) return json({ orderId: order.payment_gateway_order_id, keyId: process.env.RAZORPAY_KEY_ID, amount: Math.round(Number(order.total) * 100), currency: 'INR' });

    try {
      const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
      const gatewayOrder = await razorpay.orders.create({
        amount: Math.round(Number(order.total) * 100), currency: 'INR', receipt: order.id,
        notes: { brewmaster_order_id: order.id, store_id: storeId },
      });
      const service = createServiceClient();
      const { data: updated, error: updateError } = await service.from('orders')
        .update({ payment_method: 'razorpay', payment_gateway_order_id: gatewayOrder.id })
        .eq('id', order.id).eq('store_id', storeId).is('payment_gateway_order_id', null)
        .select('payment_gateway_order_id').maybeSingle();
      if (updateError) return json({ error: 'Payment order was created but could not be linked. Retry or contact support.' }, 500);
      if (updated?.payment_gateway_order_id) return json({ orderId: updated.payment_gateway_order_id, keyId: process.env.RAZORPAY_KEY_ID, amount: gatewayOrder.amount, currency: 'INR' });
      const { data: winner } = await service.from('orders').select('payment_gateway_order_id').eq('id', order.id).maybeSingle();
      if (!winner?.payment_gateway_order_id) return json({ error: 'Payment order could not be confirmed.' }, 500);
      return json({ orderId: winner.payment_gateway_order_id, keyId: process.env.RAZORPAY_KEY_ID, amount: gatewayOrder.amount, currency: 'INR' });
    } catch {
      return json({ error: 'Razorpay could not create the payment order.' }, 502);
    }
  },
};
