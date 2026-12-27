import { createClient } from "npm:@supabase/supabase-js@2";
import { parsePhoneNumberFromString } from "npm:libphonenumber-js@1.11.20/max";
import countryToCurrency from "npm:country-to-currency@3.0.2";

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

async function notifyWhatsApp(eventType: string, orderId: string | null, fallback: unknown = null) {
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
    let order: unknown = fallback;
    let admin: ReturnType<typeof createClient> | null = null;
    if (url && serviceKey) {
      admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      if (orderId) {
        const { data } = await admin.from("orders").select("*, order_items(*)").eq("id", orderId).maybeSingle();
        if (data) order = data;
      }
    }
    const o = (order && typeof order === "object" ? order : {}) as Record<string, any>;
    if (o.is_test_order === true) {
      console.info("WhatsApp notification skipped for test order");
      return;
    }
    if (!admin) {
      console.error("WhatsApp notification skipped: Supabase admin client unavailable");
      return;
    }
    const { data: settingsRow } = await admin.from("store_settings").select("value").eq("key", "owner_notifications").maybeSingle();
    const settings = (settingsRow?.value ?? {}) as Record<string, unknown>;
    const businessPhone = asPhone(settings.business_whatsapp);
    const personalPhone = asPhone(settings.owner_private_phone ?? settings.personal_whatsapp);
    const { data: storefrontRow } = await admin.from("store_settings").select("value").eq("key", "storefront").maybeSingle();
    const storefront = (storefrontRow?.value ?? {}) as Record<string, any>;
    const items = Array.isArray(o.order_items) ? o.order_items : [];
    const itemsText = items.map((item: Record<string, unknown>) =>
      String(item.product_name ?? item.name ?? "منتج") + " × " + String(item.quantity ?? 1) +
      (item.quality ? " — " + String(item.quality) : "")
    ).join("، ") || "لا توجد تفاصيل متاحة";
    const total = Number(o.total ?? 0);
    const shipping = Number(o.shipping_fee ?? 0);
    const paid = Number(o.payment_amount_confirmed ?? o.payment_amount_submitted ?? 0);
    const balance = Math.max(0, Number(o.balance_due_amount ?? total - paid));
    const currency = String(o.currency ?? "جنيه");
    const methodNames: Record<string,string> = { instapay: "InstaPay", orange_cash: "Orange Cash", vodafone_cash: "Vodafone Cash", etisalat_cash: "Etisalat Cash", we_pay: "WE Pay", bank_transfer: "تحويل بنكي" };
    const paymentNames: Record<string,string> = { paid: "مدفوع بالكامل", partially_paid: "مدفوع جزئيًا", pending: "قيد المراجعة", unpaid: "غير مدفوع", failed: "فشل الدفع", refunded: "مسترد" };
    const params = [
      String(o.order_number ?? orderId ?? ""),
      String(o.customer_name ?? ""),
      String(o.customer_phone ?? ""),
      String(o.city ?? o.governorate ?? ""),
      String(o.shipping_address ?? ""),
      itemsText,
      total.toLocaleString("en-US") + " " + currency,
      shipping.toLocaleString("en-US") + " " + currency,
      paid.toLocaleString("en-US") + " " + currency,
      balance.toLocaleString("en-US") + " " + currency,
      methodNames[String(o.payment_method ?? "")] ?? String(o.payment_method ?? "لم يحدد"),
      paymentNames[String(o.payment_status ?? "unpaid")] ?? String(o.payment_status ?? "غير محدد"),
      String(o.notes ?? "لا توجد ملاحظات"),
    ];
    const recipients = personalPhone ? [personalPhone] : [];
    if (!recipients.length) {
      console.error("WhatsApp notification skipped: no owner recipients configured");
      return;
    }
    const templateName = eventType === "order_created" ? "ma_new_order_store_v2" : "";
    if (!templateName) {
      console.warn("WhatsApp template not configured for event:", eventType);
      return;
    }
    for (const to of recipients) {
      const response = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
        method: "POST",
        headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "template",
          template: { name: templateName, language: { code: "ar" }, components: [{ type: "body", parameters: params.map(text => ({ type: "text", text })) }] },
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) console.error("Meta WhatsApp order notification failed", response.status, JSON.stringify(result));
      else console.info("Meta WhatsApp order notification accepted", { recipient: to.slice(-4), message_id: result?.messages?.[0]?.id ?? null });
    }
  } catch (error) {
    console.error("Meta WhatsApp order notification error:", error);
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
    const customerName = String(body.customer_name ?? "").trim().replace(/\s+/g, " ");
    const nameParts = customerName.split(" ").filter(Boolean);
    const nameFiller = ["test user", "fake name", "unknown user", "عميل تجريبي", "اسم تجريبي", "مجهول", "مجهول شخص", "اسم وهمي"];
    const nameFillerWords = new Set(["test", "user", "fake", "unknown", "مجهول", "تجريبي", "تجربة", "اختبار", "عميل", "وهمي"]);
    const validName = nameParts.length >= 2 && nameParts.length <= 5 &&
      !nameFiller.includes(customerName.toLowerCase()) &&
      !nameParts.some((part: string) => nameFillerWords.has(part.toLowerCase()) || /^(.)\1+$/u.test(part)) &&
      nameParts.every((part: string) => part.length >= 2 && /^\p{L}[\p{L}\p{M}'’.-]*$/u.test(part)) &&
      new Set(nameParts.map((part: string) => part.toLocaleLowerCase())).size >= 2;
    if (!validName) return json({ error: "INVALID_CUSTOMER_NAME" }, 400);
    const countryInput = String(body.country ?? "EG").trim().toUpperCase();
const hasObviousPhonePattern = (value: string) => {
      const digits = value.replace(/\D/g, "");
      if (digits.length < 8) return true;
      if (/^(\d)\1+$/.test(digits)) return true;
      if (/^(?:0123456789|1234567890|9876543210|0987654321)$/.test(digits)) return true;
      if (/(?:12345678|23456789|34567890|87654321|76543210|65432109)/.test(digits)) return true;
      for (let i = 0; i <= digits.length - 7; i++) {
        const part = digits.slice(i, i + 7);
        if (/^([0-9])\1{6}$/.test(part)) return true;
        let ascending = true, descending = true;
        for (let j = 1; j < part.length; j++) {
          const diff = Number(part[j]) - Number(part[j - 1]);
          if (diff !== 1) ascending = false;
          if (diff !== -1) descending = false;
        }
        if (ascending || descending) return true;
      }
      return false;
    };
    const rawPhone = String(body.customer_phone ?? "").trim()
      .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
      .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
    const normalizedPhone = rawPhone.startsWith("00") ? "+" + rawPhone.slice(2) : rawPhone;
    let parsedPhone;
    try { parsedPhone = parsePhoneNumberFromString(normalizedPhone, countryInput as any); } catch { parsedPhone = undefined; }
    const validPhone = !!parsedPhone && parsedPhone.isValid() && parsedPhone.country === countryInput && !hasObviousPhonePattern(parsedPhone.number);
    if (!validPhone) return json({ error: "INVALID_PHONE" }, 400);
    const phoneE164 = parsedPhone.number;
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

    const testAccountIds = ["ca25b39f-e480-461a-860b-4635ff42197e","10d5a5d4-be1f-4bb3-9882-695d452e7691"];
    const testAccountEmails = ["magiftsmadewithlovejustforyou@gmail.com", "mirna.select@gmail.com"];
    const isAuthorizedTestAccount = testAccountIds.includes(userData.user.id) &&
      testAccountEmails.includes(String(userData.user.email ?? "").toLowerCase()) &&
      Boolean(userData.user.email_confirmed_at);
    const requestedTestOrder = body.is_test_order === true || body.test_mode === true;
    if (requestedTestOrder && !isAuthorizedTestAccount) {
      return json({ error: "TEST_ORDERS_OWNER_ONLY" }, 403);
    }

    const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const currencyMap = countryToCurrency as Record<string, string>;
    const targetCurrency = String(currencyMap[countryInput] ?? "").toUpperCase();
    if (!/^[A-Z]{3}$/.test(targetCurrency)) return json({ error: "COUNTRY_CURRENCY_UNAVAILABLE" }, 400);
    const nowIso = new Date().toISOString();
    const { error: countryCurrencyError } = await admin.from("country_currency_map").upsert({
      country_code: countryInput, currency_code: targetCurrency, updated_at: nowIso,
    }, { onConflict: "country_code" });
    if (countryCurrencyError) {
      console.error("Country currency map update failed:", countryCurrencyError.message);
      return json({ error: "CURRENCY_CONFIGURATION_FAILED" }, 503);
    }
    let rates: Record<string, number> | null = null;
    try {
      const fxResponse = await fetch("https://open.er-api.com/v6/latest/EGP");
      if (fxResponse.ok) {
        const fxPayload = await fxResponse.json();
        if (fxPayload?.result === "success" && fxPayload?.rates && typeof fxPayload.rates === "object") rates = { EGP: 1, ...fxPayload.rates };
      }
    } catch (fxError) { console.warn("Live FX refresh failed; checking cached rates:", fxError); }
    if (rates) {
      const rows = Object.entries(rates).filter(([code, rate]) => /^[A-Z]{3}$/.test(code) && Number.isFinite(Number(rate)) && Number(rate) > 0)
        .map(([quote_currency, rate]) => ({ base_currency: "EGP", quote_currency, rate: Number(rate), updated_at: nowIso }));
      const { error: rateWriteError } = await admin.from("currency_exchange_rates").upsert(rows, { onConflict: "base_currency,quote_currency" });
      if (rateWriteError) { console.error("FX rate persistence failed:", rateWriteError.message); return json({ error: "FX_RATE_PERSIST_FAILED" }, 503); }
    } else {
      const { data: cachedRate, error: cachedRateError } = await admin.from("currency_exchange_rates")
        .select("rate,updated_at").eq("base_currency", "EGP").eq("quote_currency", targetCurrency)
        .gte("updated_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()).maybeSingle();
      if (cachedRateError || !cachedRate) return json({ error: "FX_RATE_UNAVAILABLE" }, 503);
    }
    const { data, error } = await admin.rpc("create_customer_order_with_coupon_secure", {
      p_user_id: userData.user.id,
      p_customer_name: body.customer_name,
      p_customer_email: userData.user.email ?? null,
      p_customer_phone: phoneE164,
      p_country: countryInput,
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
      if (message.includes("FX_RATE_UNAVAILABLE")) return json({ error: "FX_RATE_UNAVAILABLE" }, 503);
      if (message.includes("COUNTRY_CURRENCY_UNAVAILABLE")) return json({ error: "COUNTRY_CURRENCY_UNAVAILABLE" }, 400);
      if (message.includes("DELIVERY_DATE_TOO_SOON") || message.includes("DEPOSIT_NOT_ALLOWED") || message.includes("INVALID_BALANCE_DUE_DATE") || message.includes("INVALID_DEPOSIT_AMOUNT")) return json({ error: message.split(":")[0] }, 400);
      if (message.includes("INVALID_") || message.includes("MIXED_CURRENCIES") || message.includes("COUNTRY_CURRENCY_MISMATCH") || message.includes("COUNTRY_UNAVAILABLE") || message.includes("COUPON_")) return json({ error: "INVALID_ORDER", detail: message }, 400);
      return json({ error: "ORDER_CREATION_FAILED" }, 500);
    }
    const createdOrder = Array.isArray(data) ? data[0] : data;
    if (requestedTestOrder && isAuthorizedTestAccount && createdOrder?.id) {
      const { error: testFlagError } = await admin.from("orders").update({
        is_test_order: true, status: "pending", payment_status: "unpaid",
        payment_amount_confirmed: 0, payment_amount_submitted: null,
      }).eq("id", createdOrder.id).eq("user_id", userData.user.id);
      if (testFlagError) {
        console.error("Could not mark owner test order:", testFlagError.message);
        return json({ error: "TEST_ORDER_SETUP_FAILED" }, 500);
      }
    }
    return json({ order: data });
  } catch (error) {
    console.error("Order function error:", error);
    return json({ error: "INVALID_REQUEST" }, 400);
  }
});
