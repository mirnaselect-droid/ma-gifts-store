import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const asPhone = (value: unknown) => {
  const digits = String(value ?? "").replace(/\\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return "20" + digits.slice(1);
  return digits;
};

const paymentLabel = (status: string) => ({
  paid: "تم اعتماد السداد بالكامل ✅",
  partially_paid: "تم اعتماد دفعة جزئية 💳",
  pending: "إثبات الدفع قيد المراجعة",
  unpaid: "في انتظار الدفع",
  refunded: "تم رد المبلغ",
}[status] ?? status);

const orderLabel = (status: string) => ({
  pending: "تم استلام الطلب",
  confirmed: "تم تأكيد الطلب ✅",
  processing: "الهدية قيد الإعداد والتغليف 🎁",
  shipped: "خرجت الشحنة للتوصيل 🚚",
  delivered: "تم التسليم ❤️",
  cancelled: "تم إلغاء الطلب",
}[status] ?? status);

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
    if (!url || !publishableKey || !serviceKey) return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500);

    const userClient = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return json({ error: "AUTH_REQUIRED" }, 401);

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: owner, error: ownerError } = await admin
      .from("store_admins").select("user_id").eq("user_id", userData.user.id).maybeSingle();
    if (ownerError || !owner) return json({ error: "OWNER_ONLY" }, 403);

    const body = await req.json();
    const orderId = String(body.order_id ?? "");
    const updateType = String(body.update_type ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
      return json({ error: "INVALID_ORDER" }, 400);
    }
    if (!["order_confirmation", "payment_update"].includes(updateType)) {
      return json({ error: "INVALID_UPDATE_TYPE" }, 400);
    }

    const { data: order, error: orderError } = await admin
      .from("orders").select("*, order_items(*)").eq("id", orderId).maybeSingle();
    if (orderError || !order) return json({ error: "ORDER_NOT_FOUND" }, 404);
    if (order.is_test_order === true) return json({ success: true, skipped: true, reason: "test_order" });
    if (updateType === "order_confirmation" && order.status !== "confirmed") {
      return json({ error: "ORDER_MUST_BE_CONFIRMED_FIRST" }, 409);
    }
    if (updateType === "payment_update" && !["paid", "partially_paid"].includes(order.payment_status)) {
      return json({ error: "PAYMENT_MUST_BE_APPROVED_FIRST" }, 409);
    }
    if (!order.customer_phone) return json({ error: "CUSTOMER_PHONE_MISSING" }, 400);

    const { data: settings, error: settingsError } = await admin
      .from("store_settings").select("value").eq("key", "owner_notifications").maybeSingle();
    if (settingsError) return json({ error: "NOTIFICATION_SETTINGS_UNAVAILABLE" }, 500);
    const config = settings?.value ?? {};
    const businessPhone = asPhone(config.business_whatsapp);
    const personalPhone = asPhone(config.owner_private_phone ?? config.personal_whatsapp);
    const webhookUrl = Deno.env.get("MAKE_WEBHOOK_URL");
    if (!webhookUrl) return json({ error: "MAKE_WEBHOOK_URL_NOT_CONFIGURED" }, 503);

    const items = Array.isArray(order.order_items) ? order.order_items : [];
    const itemsText = items.map((item: Record<string, unknown>) =>
      "• " + String(item.product_name ?? "منتج") + " × " + String(item.quantity ?? 1) +
      (item.quality ? " — " + String(item.quality) : "") +
      " — " + Number(item.line_total ?? 0).toLocaleString("en-US") + " " + String(order.currency ?? "EGP")
    ).join("\n");
    const total = Number(order.total ?? 0);
    const paid = Number(order.payment_amount_confirmed ?? 0);
    const balance = Math.max(0, Number(order.balance_due_amount ?? total - paid));
    const common = {
      order_number: order.order_number,
      customer_name: order.customer_name,
      customer_phone: order.customer_phone,
      city: order.city,
      country_code: order.country_code,
      shipping_address: order.shipping_address,
      items_text: itemsText,
      total,
      shipping_fee: Number(order.shipping_fee ?? 0),
      currency: order.currency ?? "EGP",
      paid,
      balance,
      payment_status: order.payment_status,
      payment_status_ar: paymentLabel(String(order.payment_status)),
      order_status: order.status,
      order_status_ar: orderLabel(String(order.status)),
      payment_method: order.payment_method,
      notes: order.notes ?? "",
      expected_delivery_date: order.estimated_delivery_date ?? order.delivery_scheduled_date ?? "",
      track_url: "https://ma-gifts.pages.dev/track",
      is_test_order: false,
    };

    const payload = {
      event_type: updateType === "order_confirmation" ? "owner_order_confirmed" : "owner_payment_approved",
      update_type: updateType,
      order_id: order.id,
      order: { ...order, order_items: items },
      customer_notification: { ...common, recipient_phone: asPhone(order.customer_phone) },
      business_notification: { ...common, recipient_phone: businessPhone, internal_only: true },
      personal_notification: { ...common, recipient_phone: personalPhone, internal_only: true },
      emitted_at: new Date().toISOString(),
    };

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      console.error("Make webhook rejected notification:", response.status, await response.text());
      return json({ error: "NOTIFICATION_DELIVERY_FAILED" }, 502);
    }
    return json({
      success: true,
      accepted_by_automation: true,
      customer_notification: Boolean(payload.customer_notification.recipient_phone),
      business_notification: Boolean(businessPhone),
      personal_notification: Boolean(personalPhone),
    });
  } catch (error) {
    console.error("Order notification error:", error);
    return json({ error: "INVALID_REQUEST" }, 400);
  }
});
