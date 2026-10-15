import { GoogleGenAI } from '@google/genai';
import { authenticate, json, readJson } from '../server/supabase.js';

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
    let auth;
    try { auth = await authenticate(request); }
    catch { return json({ error: 'Authentication service is unavailable.' }, 503); }
    if (auth.error) return json({ error: auth.error }, auth.status);
    const body = await readJson(request);
    const storeId = typeof body?.storeId === 'string' ? body.storeId : '';
    const question = typeof body?.question === 'string' ? body.question.trim().slice(0, 500) : '';
    if (!storeId || question.length < 2) return json({ error: 'Choose a shop and enter a question.' }, 400);
    if (!process.env.GEMINI_API_KEY) return json({ error: 'Gemini is not configured. Demo mode remains available.' }, 503);

    const membership = await auth.client.from('store_members').select('store_id').eq('store_id', storeId).eq('user_id', auth.user.id).eq('active', true).maybeSingle();
    if (membership.error || !membership.data) return json({ error: 'You do not have access to this shop.' }, 403);
    const { data: withinQuota, error: quotaError } = await auth.client.rpc('consume_copilot_quota');
    if (quotaError) return json({ error: 'AI usage could not be authorized.' }, 503);
    if (!withinQuota) return json({ error: 'You reached the copilot limit of 30 requests per hour.' }, 429);
    const { data: metrics, error: metricsError } = await auth.client.rpc('get_copilot_metrics', { p_store_id: storeId });
    if (metricsError || !metrics) return json({ error: 'Shop metrics could not be loaded.' }, 403);
    const { count: trackedIngredients, error: inventoryError } = await auth.client
      .from('ingredients').select('id', { count: 'exact', head: true }).eq('store_id', storeId);
    if (inventoryError) return json({ error: 'Live inventory data could not be checked.' }, 503);

    // An empty low-stock list is ambiguous when the shop has no tracked ingredients.
    // Do not let the model turn missing inventory records into a claim that stock is healthy.
    if ((trackedIngredients ?? 0) === 0 && /stock|inventory|restock|reorder/i.test(question)) {
      return json({
        answer: 'I can’t recommend a restock yet because this connected shop has no live ingredient inventory records. Add ingredients with their current quantities and reorder levels first. The Inventory page is still using local demo data, so those entries are not available to Gemini.',
        source: 'live shop data',
      });
    }
    const shopMetrics = { ...metrics, trackedIngredients: trackedIngredients ?? 0 };
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const result = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
        contents: `You are BrewMaster's spoken shop-operations assistant. Reply in plain text, in 1 to 3 short sentences (maximum 55 words), natural to hear aloud. Do not use Markdown, bullets, asterisks, raw JSON, or internal metric field names. Use only the supplied metrics; state uncertainty when data is missing. Do not invent predictions, costs, profit, tax advice, or actions already taken. For inventory questions, trackedIngredients is the count of live inventory records and lowStock contains records at or below their configured reorder level. If trackedIngredients is 0, say live inventory has not been added, and never claim stock is healthy or restocking is unnecessary. For broad questions about what to do now, name the practical next setup step based on the known data gaps, and clarify that demo-only pages do not update live metrics. Metrics: ${JSON.stringify(shopMetrics)}\n\nManager question: ${question}`,
      });
      return json({ answer: result.text || 'I could not form an answer from the available shop data.', source: 'live shop data' });
    } catch (error) {
      // Keep provider diagnostics in server logs without ever logging the API key,
      // request headers, or shop question.
      const status = Number(error?.status || error?.httpStatus || 0);
      const name = error instanceof Error ? error.name : 'UnknownError';
      console.error('[BrewMaster] Gemini request failed', { status, name });
      const message = status === 401 || status === 403
        ? 'Gemini rejected the server API key or this project is not enabled for the Gemini API. Check GEMINI_API_KEY in Vercel.'
        : status === 404
          ? 'Gemini could not find the configured model. Check GEMINI_MODEL in Vercel.'
          : status === 429
            ? 'Gemini rate limit or quota was reached. Check your Google AI Studio project and try again later.'
            : status >= 500
              ? 'Gemini is temporarily unavailable. Please try again shortly.'
              : 'Gemini could not process this request. Check the Vercel function logs for the error status.';
      return json({ error: message }, 502);
    }
  },
};
