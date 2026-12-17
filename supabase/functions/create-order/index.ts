import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const MAKE_WEBHOOK_URL = "https://hook.eu1.make.com/m12bef0viy0m5i0duarc7ot8lqxfudya";

async function notifyMake(eventType: string, orderId: string | null, fallback: unknown = null) {
  const apiKey = Deno.env.get("MAKE_WEBHOOK_API_KEY");
  if (!apiKey) {
    console.warn("Make notification skipped: MAKE_WEBHOOK_API_KEY is not configured");
    return;
  }
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const serviceKey = secretKeys.default;
    let order: unknown = fallback;
    if (url && serviceKey && orderId) {
      const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data } = await admin.from("orders").select("*, order_items(*)").eq("id", orderId).maybeSingle();
      if (data) order = data;
    }
    const orderRecord = (order && typeof order === "object" ? order : {}) as Record<string, unknown>;
    const paymentStatus = String(orderRecord.payment_status ?? "pending");
    const paymentStatusLabelAr = paymentStatus === "paid"
      ? "تم تأكيد الدفع"
      : paymentStatus === "pending"
        ? "إثبات الدفع قيد المراجعة"
        : paymentStatus === "partially_paid"
          ? "تم تسجيل دفعة جزئية وباقي مبلغ مستحق"
          : "في انتظار الدفع";
    const expectedArrival = orderRecord.estimated_delivery_date ?? orderRecord.delivery_scheduled_date ?? null;
    const customerNotification = {
      recipient_phone: orderRecord.customer_phone ?? null,
      customer_name: orderRecord.customer_name ?? null,
      order_number: orderRecord.order_number ?? null,
      total: orderRecord.total ?? null,
      currency: orderRecord.currency ?? "EGP",
      payment_status: paymentStatus,
      payment_status_ar: paymentStatusLabelAr,
      expected_arrival_date: expectedArrival,
      contact_whatsapp: "+201288089942",
      message_rule: "Send only from the M&A Gifts business WhatsApp number. Never use the owner's personal number for customer communication.",
    };
    const ownerNotification = {
      recipient_phone: "+201210597683",
      order_number: orderRecord.order_number ?? null,
      customer_name: orderRecord.customer_name ?? null,
      total: orderRecord.total ?? null,
      currency: orderRecord.currency ?? "EGP",
      payment_status: paymentStatus,
      is_test_order: orderRecord.is_test_order === true,
      message_rule: "Internal notification only. Never contact customers from this number.",
    };
    const response = await fetch(MAKE_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-make-apikey": apiKey },
      body: JSON.stringify({ event_type: eventType, order_id: orderId, order, customer_notification: customerNotification, owner_notification: ownerNotification, emitted_at: new Date().toISOString() }),
    });
    if (!response.ok) console.error("Make notification failed:", response.status, await response.text());
  } catch (error) {
    console.error("Make notification error:", error);
  }
}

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
    const secretKey = secretKeys.default;
    if (!url || !publishableKey || !secretKey) {
      console.error("Required Supabase function environment is missing");
      return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500);
    }

    const userClient = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return json({ error: "AUTH_REQUIRED" }, 401);

    const body = await req.json();
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 50) return json({ error: "INVALID_CART" }, 400);

    const items = rawItems.map((item: Record<string, unknown>) => ({
      product_id: item.product_id ?? item.id,
      quantity: Number(item.quantity ?? item.qty),
      quality: typeof item.quality === "string" ? item.quality : null,
    }));
    const hasInvalidProductId = items.some((item: { product_id: unknown }) =>
      typeof item.product_id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.product_id)
    );
    if (hasInvalidProductId) return json({ error: "INVALID_CART_ITEM", detail: "INVALID_PRODUCT_ID" }, 400);
    const hasInvalidQuantity = items.some((item: { quantity: unknown }) =>
      !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 || Number(item.quantity) > 20
    );
    if (hasInvalidQuantity) return json({ error: "INVALID_CART_ITEM", detail: "INVALID_QUANTITY" }, 400);

    const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin.rpc("create_customer_order_with_coupon_secure", {
      p_user_id: userData.user.id,
      p_customer_name: body.customer_name,
      p_customer_email: userData.user.email ?? null,
      p_customer_phone: body.customer_phone,
      p_country: body.country,
      p_city: body.city,
      p_shipping_address: body.shipping_address,
      p_notes: body.notes ?? "",
      p_payment_method: body.payment_method,
      p_items: items,
      p_coupon_code: typeof body.coupon_code === "string" ? body.coupon_code.trim() : null,
      p_delivery_date: body.delivery_date || null,
      p_use_deposit: body.use_deposit === true,
      p_balance_due_date: body.balance_due_date || null,
      p_deposit_amount: body.deposit_amount == null ? null : Number(body.deposit_amount),
    });

    if (error) {
      const message = error.message ?? "";
      console.error("Order creation rejected:", message);
      if (message.includes("OUT_OF_STOCK")) return json({ error: "OUT_OF_STOCK" }, 409);
      if (message.includes("PRODUCT_UNAVAILABLE")) return json({ error: "PRODUCT_UNAVAILABLE" }, 409);
      if (message.includes("DELIVERY_DATE_TOO_SOON") || message.includes("DEPOSIT_NOT_ALLOWED") || message.includes("INVALID_BALANCE_DUE_DATE") || message.includes("INVALID_DEPOSIT_AMOUNT")) return json({ error: message.split(":")[0] }, 400);
      if (message.includes("INVALID_") || message.includes("MIXED_CURRENCIES") || message.includes("COUNTRY_CURRENCY_MISMATCH") || message.includes("COUNTRY_UNAVAILABLE") || message.includes("COUPON_")) return json({ error: "INVALID_ORDER", detail: message }, 400);
      return json({ error: "ORDER_CREATION_FAILED" }, 500);
    }
    const createdOrder = Array.isArray(data) ? data[0] : data;
    const testAccountIds = ["ca25b39f-e480-461a-860b-4635ff42197e","10d5a5d4-be1f-4bb3-9882-695d452e7691"];
    if (testAccountIds.includes(userData.user.id) && createdOrder?.id) {
      const { error: testFlagError } = await admin.from("orders").update({
        is_test_order: true, status: "pending", payment_status: "unpaid",
        payment_amount_confirmed: 0, payment_amount_submitted: null,
      }).eq("id", createdOrder.id).eq("user_id", userData.user.id);
      if (testFlagError) {
        console.error("Could not mark owner test order:", testFlagError.message);
        return json({ error: "TEST_ORDER_SETUP_FAILED" }, 500);
      }
    }
    await notifyMake("order_created", createdOrder?.id ?? null, createdOrder);
    return json({ order: data });
  } catch (error) {
    console.error("Order function error:", error);
    return json({ error: "INVALID_REQUEST" }, 400);
  }
});
