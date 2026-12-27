import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

const asPhone = (value: unknown): string => {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return "20" + digits.slice(1);
  return digits;
};

async function notifyWhatsApp(eventType: string, orderId: string, fallback: unknown = null) {
  try {
    const token = Deno.env.get("META_WHATSAPP_ACCESS_TOKEN");
    const phoneNumberId = Deno.env.get("META_WHATSAPP_PHONE_NUMBER_ID") ?? "862685676923787";
    const apiVersion = Deno.env.get("META_GRAPH_API_VERSION") ?? "v27.0";
    if (!token) {
      console.warn("WhatsApp Cloud API skipped: META_WHATSAPP_ACCESS_TOKEN is not configured");
      return;
    }
    const url = Deno.env.get("SUPABASE_URL");
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const serviceKey = secretKeys.default;
    if (!url || !serviceKey) {
      console.error("WhatsApp notification skipped: Supabase admin client unavailable");
      return;
    }
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: order, error: orderError } = await admin.from("orders").select("id,order_number,customer_name,customer_phone,total,currency,payment_method,payment_status,payment_amount_submitted,payment_submitted_at,payment_receipt_uploaded_at,is_test_order").eq("id", orderId).maybeSingle();
    if (orderError || !order) {
      console.error("WhatsApp payment notification: order lookup failed");
      return;
    }
    if (order.is_test_order === true) {
      console.info("WhatsApp notification skipped for test order");
      return;
    }
    const { data: settingsRow } = await admin.from("store_settings").select("value").eq("key", "owner_notifications").maybeSingle();
    const settings = (settingsRow?.value ?? {}) as Record<string, unknown>;
    const personalPhone = asPhone(settings.owner_private_phone ?? settings.personal_whatsapp);
    const recipients = personalPhone ? [personalPhone] : [];
    if (!recipients.length) {
      console.error("WhatsApp payment notification skipped: no owner recipients configured");
      return;
    }
    const amount = Number(order.payment_amount_submitted ?? 0);
    const when = String(order.payment_submitted_at ?? order.payment_receipt_uploaded_at ?? new Date().toISOString());
    const status = "إثبات الدفع قيد المراجعة";
    const params = [
      String(order.order_number ?? orderId),
      String(order.customer_name ?? ""),
      String(order.customer_phone ?? ""),
      amount.toLocaleString("en-US") + " جنيه",
      when,
      status,
    ];
    for (const to of recipients) {
      const response = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "template",
          template: { name: "ma_payment_proof", language: { code: "ar" }, components: [{ type: "body", parameters: params.map(text => ({ type: "text", text })) }] },
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) console.error("Meta WhatsApp payment notification failed", response.status, JSON.stringify(result));
      else console.info("Meta WhatsApp payment notification accepted", { recipient: to.slice(-4), message_id: result?.messages?.[0]?.id ?? null });
    }
  } catch (error) {
    console.error("Meta WhatsApp payment notification error:", error);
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
    const ownerTestEmails = ["magiftsmadewithlovejustforyou@gmail.com", "mirna.select@gmail.com"];
    const isOwnerTestOrder = ownerTestAccountIds.includes(userData.user.id) &&
      ownerTestEmails.includes(String(userData.user.email ?? "").toLowerCase()) &&
      Boolean(userData.user.email_confirmed_at) && order.is_test_order === true;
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
    return json({ success: true, payment_status: "pending", receipt_received: true });
  } catch (error) {
    console.error("Payment confirmation error:", error);
    return json({ error: "INVALID_REQUEST" }, 400);
  }
});