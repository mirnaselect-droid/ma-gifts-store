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
    if (!response.ok) {
      console.error("Make notification failed:", response.status, await response.text());
    }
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
    if (!url || !publishableKey || !secretKey) return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500);

    const userClient = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: authError } = await userClient.auth.getUser(token);
    if (authError || !userData.user) return json({ error: "AUTH_REQUIRED" }, 401);

    const body = await req.json();
    const orderId = String(body.order_id ?? "");
    const method = String(body.payment_method ?? "");
    const reference = String(body.payment_reference ?? "").trim();
    const receiptPath = String(body.payment_receipt_path ?? "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(orderId)) {
      return json({ error: "INVALID_ORDER" }, 400);
    }
    if (reference.length > 120 || (reference.length > 0 && reference.length < 3)) {
      return json({ error: "INVALID_REFERENCE" }, 400);
    }
    if (receiptPath.length > 300) return json({ error: "INVALID_RECEIPT" }, 400);
    const parts = receiptPath.split("/");
    if (parts.length !== 3 || parts[0] !== userData.user.id || parts[1] !== orderId ||
        !/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(parts[2])) {
      return json({ error: "INVALID_RECEIPT" }, 400);
    }
    const allowed = ["instapay", "orange_cash", "vodafone_cash", "etisalat_cash", "we_pay", "bank_transfer"];
    if (!allowed.includes(method)) return json({ error: "INVALID_PAYMENT_METHOD" }, 400);

    const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: order, error: orderError } = await admin.from("orders")
      .select("id,user_id,payment_status,status,total,deposit_required,deposit_amount,payment_amount_confirmed,is_test_order")
      .eq("id", orderId).eq("user_id", userData.user.id).maybeSingle();
    if (orderError || !order) return json({ error: "ORDER_NOT_FOUND" }, 404);
    if (["paid", "refunded"].includes(order.payment_status)) return json({ error: "PAYMENT_ALREADY_CLOSED" }, 409);
    if (order.status === "cancelled") return json({ error: "ORDER_CANCELLED" }, 409);
    const hasConfirmedPayment = Number(order.payment_amount_confirmed || 0) > 0;
    const outstandingAmount = Math.max(0, Number(order.total || 0) - Number(order.payment_amount_confirmed || 0));
    const minimumDeposit = order.deposit_required === true && !hasConfirmedPayment
      ? Number(order.deposit_amount || 0)
      : 0;
    const submittedAmount = Number(body.payment_amount);
    const ownerTestAccountIds = ["ca25b39f-e480-461a-860b-4635ff42197e","10d5a5d4-be1f-4bb3-9882-695d452e7691"];
    const isOwnerTestOrder = ownerTestAccountIds.includes(userData.user.id) && order.is_test_order === true;
    const amountIsValid = isOwnerTestOrder
      ? Number.isFinite(submittedAmount) && submittedAmount > 0 && submittedAmount <= Number(order.total || 0) + 0.01
      : Number.isFinite(submittedAmount) && submittedAmount > 0 && submittedAmount <= outstandingAmount + 0.01 &&
        (order.deposit_required === true ? submittedAmount + 0.01 >= minimumDeposit : Math.abs(submittedAmount - outstandingAmount) <= 0.01);
    if (!amountIsValid) {
      return json({ error: "PAYMENT_AMOUNT_MISMATCH", minimum_amount: minimumDeposit, outstanding_amount: outstandingAmount }, 400);
    }

    const { data: setting, error: settingError } = await admin.from("store_settings")
      .select("value").eq("key", "storefront").maybeSingle();
    if (settingError) return json({ error: "PAYMENT_SETTINGS_UNAVAILABLE" }, 500);
    const storefront = setting?.value ?? {};
    const payments = storefront.payments ?? {};
    const wallets = storefront.wallets ?? {};
    const configuredWallets: Record<string, string[]> = {
      orange_cash: wallets.orange_cash_numbers?.length ? wallets.orange_cash_numbers : [wallets.orange_cash].filter(Boolean),
      vodafone_cash: wallets.vodafone_cash_numbers?.length ? wallets.vodafone_cash_numbers : [wallets.vodafone_cash].filter(Boolean),
      etisalat_cash: wallets.etisalat_cash_numbers?.length ? wallets.etisalat_cash_numbers : [wallets.etisalat_cash].filter(Boolean),
      we_pay: wallets.we_pay_numbers?.length ? wallets.we_pay_numbers : [wallets.we_pay].filter(Boolean),
    };
    if (method === "instapay" && (payments.instapay_enabled === false || !(payments.instapay_handle || payments.instapay_url || payments.instapay_handles?.length))) {
      return json({ error: "PAYMENT_METHOD_UNAVAILABLE" }, 400);
    }
    if (method in configuredWallets && configuredWallets[method].length === 0) return json({ error: "PAYMENT_METHOD_UNAVAILABLE" }, 400);
    if (method === "bank_transfer" && !payments.bank_account_number) return json({ error: "PAYMENT_METHOD_UNAVAILABLE" }, 400);

    const folder = `${userData.user.id}/${orderId}`;
    const { data: uploadedFiles, error: listError } = await admin.storage.from("payment-receipts")
      .list(folder, { search: parts[2], limit: 10 });
    if (listError || !uploadedFiles?.some((file) => file.name === parts[2])) {
      return json({ error: "RECEIPT_NOT_FOUND" }, 400);
    }

    const now = new Date().toISOString();
    const { error: updateError } = await admin.from("orders").update({
      payment_method: method,
      payment_reference: reference || null,
      payment_receipt_path: receiptPath,
      payment_receipt_uploaded_at: now,
      payment_submitted_at: now,
      payment_amount_submitted: submittedAmount,
      payment_status: "pending",
      ...(isOwnerTestOrder ? { status: "pending", payment_amount_confirmed: 0 } : {}),
      updated_at: now,
    }).eq("id", orderId).eq("user_id", userData.user.id);
    if (updateError) {
      console.error("Payment confirmation update failed:", updateError.message);
      return json({ error: "PAYMENT_SUBMISSION_FAILED" }, 500);
    }
    await notifyMake("payment_submitted", orderId, { order_id: orderId, payment_status: "pending", is_test_order: isOwnerTestOrder, payment_method: method, payment_amount_submitted: submittedAmount, payment_reference: reference || null, payment_receipt_path: receiptPath });
    return json({ success: true, payment_status: "pending", receipt_received: true });
  } catch (error) {
    console.error("Payment confirmation error:", error);
    return json({ error: "INVALID_REQUEST" }, 400);
  }
});