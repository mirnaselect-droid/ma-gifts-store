import { createClient } from "npm:@supabase/supabase-js@2";

const OWNER_IDS = new Set([
  "ca25b39f-e480-461a-860b-4635ff42197e",
  "10d5a5d4-be1f-4bb3-9882-695d452e7691",
]);
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token) return json({ error: "AUTH_REQUIRED" }, 401);

    const url = Deno.env.get("SUPABASE_URL");
    const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const publishableKey = publishableKeys.default;
    const serviceKey = secretKeys.default;
    if (!url || !publishableKey || !serviceKey) {
      console.error("Owner order translation: Supabase environment unavailable");
      return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500);
    }

    const userClient = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(token);
    const user = authData.user;
    if (authError || !user) return json({ error: "AUTH_REQUIRED" }, 401);
    if (!OWNER_IDS.has(user.id)) return json({ error: "OWNER_ONLY" }, 403);

    const body = await req.json().catch(() => ({}));
    const orderId = String(body.order_id ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
      return json({ error: "INVALID_ORDER_ID" }, 400);
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: order, error: orderError } = await admin
      .from("orders").select("*").eq("id", orderId).maybeSingle();
    if (orderError) {
      console.error("Owner order translation: order lookup failed", orderError.message);
      return json({ error: "ORDER_LOOKUP_FAILED" }, 500);
    }
    if (!order) return json({ error: "ORDER_NOT_FOUND" }, 404);
    const { data: items, error: itemsError } = await admin
      .from("order_items")
      .select("product_name,quantity,unit_price,line_total,quality,quality_snapshot,product_snapshot")
      .eq("order_id", orderId);
    if (itemsError) {
      console.error("Owner order translation: items lookup failed", itemsError.message);
      return json({ error: "ORDER_ITEMS_LOOKUP_FAILED" }, 500);
    }
    const sourcePayload = {
      order: {
        order_number: order.order_number, customer_name: order.customer_name,
        customer_email: order.customer_email, customer_phone: order.customer_phone,
        country_code: order.country_code, city: order.city, shipping_address: order.shipping_address,
        notes: order.notes, status: order.status, payment_status: order.payment_status,
        payment_method: order.payment_method, subtotal: order.subtotal, shipping_fee: order.shipping_fee,
        discount_amount: order.discount_amount, total: order.total, currency: order.currency,
        delivery_min_days: order.delivery_min_days, delivery_max_days: order.delivery_max_days,
        estimated_delivery_date: order.estimated_delivery_date,
        delivery_scheduled_date: order.delivery_scheduled_date, deposit_required: order.deposit_required,
        deposit_amount: order.deposit_amount, balance_due_date: order.balance_due_date,
        balance_due_amount: order.balance_due_amount, payment_reference: order.payment_reference,
        tracking_note: order.tracking_note, shipped_at: order.shipped_at, delivery_window_start: order.delivery_window_start, delivery_window_end: order.delivery_window_end, payment_amount_submitted: order.payment_amount_submitted, payment_amount_confirmed: order.payment_amount_confirmed, payment_receipt_uploaded_at: order.payment_receipt_uploaded_at, coupon_code: order.coupon_code, created_at: order.created_at
      },
      items: (items ?? []).map((item: Record<string, any>) => ({
        product_name: item.product_name, quantity: item.quantity,
        quality: item.quality ?? item.quality_snapshot?.tier ?? item.product_snapshot?.selected_quality ?? null,
        description: item.product_snapshot?.description_en ?? item.product_snapshot?.description_ar ?? null,
        unit_price: item.unit_price, line_total: item.line_total
      }))
    };
    const sourceText = JSON.stringify(sourcePayload);
    if (sourceText.length > 18000) return json({ error: "ORDER_TOO_LARGE_TO_TRANSLATE" }, 413);

    const { data: existing, error: existingError } = await admin
      .from("owner_order_translations")
      .select("source_text,translated_text,source_language,translated_at")
      .eq("order_id", orderId)
      .maybeSingle();
    if (existingError) {
      console.error("Owner order translation: saved translation lookup failed", existingError.message);
      return json({ error: "TRANSLATION_LOOKUP_FAILED" }, 500);
    }
    if (existing?.source_text === sourceText && existing?.translated_text && /[\u0600-\u06FF]/.test(existing.translated_text) && !existing.translated_text.includes("[object Object]")) {
      return json({ translation: existing, cached: true });
    }

    const cloudflareAccountId = Deno.env.get("CLOUDFLARE_ACCOUNT_ID");
    const cloudflareApiToken = Deno.env.get("CLOUDFLARE_API_TOKEN");
    if (!cloudflareAccountId || !cloudflareApiToken) {
      console.error("Owner order translation: Cloudflare Workers AI is not configured");
      return json({ error: "TRANSLATION_PROVIDER_NOT_CONFIGURED" }, 503);
    }

    const flattenSource = (value: unknown, prefix = ""): string[] => {
      if (value == null || value === "") return [];
      if (Array.isArray(value)) return value.flatMap((item, index) => flattenSource(item, prefix ? `${prefix} ${index + 1}` : `item ${index + 1}`));
      if (typeof value === "object") return Object.entries(value as Record<string, unknown>)
        .flatMap(([key, item]) => flattenSource(item, key.replace(/_/g, " ")));
      return [`${prefix}: ${String(value)}`];
    };
    const notesText = String(order.notes ?? "").trim();
    const detectLanguage = (text: string): string => {
      const value = text.toLowerCase();
      if (/\b(bonjour|merci|je |commande|livraison|souhaite|adresse)\b/.test(value)) return "fr";
      if (/\b(hallo|danke|bitte|bestellung|lieferung)\b/.test(value)) return "de";
      if (/\b(hola|gracias|pedido|entrega|quiero)\b/.test(value)) return "es";
      if (/\b(merhaba|teşekkür|sipariş|teslimat)\b/.test(value)) return "tr";
      return "en";
    };
    const translateText = async (text: string, sourceLang: string): Promise<string> => {
      if (!text.trim()) return "";
      const translationResponse = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${cloudflareAccountId}/ai/run/@cf/meta/m2m100-1.2b`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${cloudflareApiToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ text, source_lang: sourceLang, target_lang: "ar" }),
        },
      );
      const payload = await translationResponse.json().catch(() => ({}));
      const extractTranslatedText = (value: unknown, depth = 0): string => {
        if (depth > 5 || value == null) return "";
        if (typeof value === "string") return value.trim() === "[object Object]" ? "" : value.trim();
        if (typeof value !== "object" || Array.isArray(value)) return "";
        const object = value as Record<string, unknown>;
        for (const key of ["translated_text", "text", "translation", "response", "content", "output_text"]) {
          const extracted = extractTranslatedText(object[key], depth + 1);
          if (extracted) return extracted;
        }
        return "";
      };
      const translated = extractTranslatedText(payload?.result?.translated_text ?? payload?.translated_text ?? payload?.result);
      if (!translationResponse.ok || !translated || !/[\u0600-\u06FF]/.test(translated)) {
        console.error("Dedicated translation model failed", translationResponse.status);
        throw new Error("TRANSLATION_PROVIDER_FAILED");
      }
      return translated;
    };
    const reportSource = flattenSource({ order: { ...sourcePayload.order, notes: undefined }, items: sourcePayload.items }).join("\n");
    const [translatedReport, translatedNotes] = await Promise.all([
      translateText(reportSource, "en"),
      notesText ? translateText(notesText, detectLanguage(notesText)) : Promise.resolve(""),
    ]);
    const translatedText = [
      "تفاصيل الطلب الكاملة",
      translatedReport,
      translatedNotes ? "\nملاحظات العميلة:\n" + translatedNotes : "",
    ].filter(Boolean).join("\n\n");
    const sourceLanguage = notesText ? detectLanguage(notesText).toUpperCase() : "English";
    if (!translatedText || !/[\u0600-\u06FF]/.test(translatedText) || translatedText.includes("[object Object]")) {
      return json({ error: "INCOMPLETE_ARABIC_TRANSLATION" }, 502);
    }
    const detectedSourceLanguage = sourceLanguage === "FR" ? "French" : sourceLanguage === "DE" ? "German" : sourceLanguage === "ES" ? "Spanish" : sourceLanguage === "TR" ? "Turkish" : sourceLanguage === "EN" ? "English" : sourceLanguage;

    const row = {
      order_id: orderId,
      source_text: sourceText,
      translated_text: translatedText,
      source_language: detectedSourceLanguage || "Unknown",
      provider: "cloudflare-workers-ai",
      model: "@cf/meta/m2m100-1.2b",
      translated_at: new Date().toISOString(),
      created_by: user.id,
    };
    const { data: saved, error: saveError } = await admin
      .from("owner_order_translations")
      .upsert(row, { onConflict: "order_id" })
      .select("source_text,translated_text,source_language,translated_at")
      .single();
    if (saveError) {
      console.error("Owner order translation: save failed", saveError.message);
      return json({ error: "TRANSLATION_SAVE_FAILED" }, 500);
    }
    return json({ translation: saved, cached: false });
  } catch (error) {
    console.error("Owner order translation failed", error instanceof Error ? error.message : "unknown error");
    return json({ error: "INVALID_REQUEST" }, 400);
  }
});
