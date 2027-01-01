import { createClient } from "npm:@supabase/supabase-js@2";
import { parsePhoneNumberFromString } from "npm:libphonenumber-js@1.11.20/max";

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
    if (body.use_deposit === true && countryInput === "EG") {
      const deliveryDateValue = String(body.delivery_date ?? "");
      const balanceDueDateValue = String(body.balance_due_date ?? "");
      const validDate = (value: string) => { const timestamp = Date.parse(value + "T00:00:00Z"); return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value; };
      if (!validDate(deliveryDateValue) || !validDate(balanceDueDateValue) || Date.parse(balanceDueDateValue + "T00:00:00Z") > Date.parse(deliveryDateValue + "T00:00:00Z") - 5 * 86400000) {
        return json({ error: "INVALID_BALANCE_DUE_DATE" }, 400);
      }
    }
const hasObviousPhonePattern = (value: string) => {
      const digits = value.replace(/\D/g, "");
      if (digits.length < 8) return false;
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
    if (countryInput !== "EG") {
      try {
        const fxResponse = await fetch("https://open.er-api.com/v6/latest/EGP", { signal: AbortSignal.timeout(7000) });
        const fxData = await fxResponse.json().catch(() => ({}));
        if (fxResponse.ok && fxData?.result === "success" && fxData?.base_code === "EGP" && fxData?.rates) {
          const rateRows = Object.entries(fxData.rates)
            .filter(([currency, rate]) => /^[A-Z]{3}$/.test(currency) && Number.isFinite(Number(rate)) && Number(rate) > 0)
            .map(([currency, rate]) => ({
              base_currency: "EGP",
              quote_currency: currency,
              rate: Number(rate),
              updated_at: new Date().toISOString(),
            }));
          if (rateRows.length) {
            const { error: fxSaveError } = await admin
              .from("currency_exchange_rates")
              .upsert(rateRows, { onConflict: "base_currency,quote_currency" });
            if (fxSaveError) console.error("FX refresh could not be saved; existing rates will be used", fxSaveError.message);
          }
        } else {
          console.warn("FX refresh unavailable; existing stored rates will be used");
        }
      } catch (fxError) {
        console.warn("FX refresh failed; existing stored rates will be used", fxError instanceof Error ? fxError.message : "unknown");
      }
    }
    const { data, error } = await admin.rpc("create_customer_order_with_coupon_secure", {
      p_user_id: userData.user.id,
      p_customer_name: body.customer_name,
      p_customer_email: userData.user.email ?? null,
      p_customer_phone: phoneE164,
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
      if (message.includes("FX_RATE_UNAVAILABLE")) return json({ error: "FX_RATE_UNAVAILABLE" }, 503);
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
