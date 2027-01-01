import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "METHOD_NOT_ALLOWED" }, 405);
  try {
    const auth = req.headers.get("Authorization") ?? "";
    const jwt = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    if (!jwt) return reply({ error: "AUTH_REQUIRED" }, 401);

    const url = Deno.env.get("SUPABASE_URL");
    const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const publishableKey = publishableKeys.default;
    const serviceKey = secretKeys.default;
    if (!url || !publishableKey || !serviceKey) return reply({ error: "SERVER_CONFIGURATION_ERROR" }, 500);

    const userClient = createClient(url, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(jwt);
    if (authError || !authData.user) return reply({ error: "AUTH_REQUIRED" }, 401);

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: allowed, error: allowError } = await admin.from("store_admins")
      .select("user_id").eq("user_id", authData.user.id).maybeSingle();
    if (allowError || !allowed) return reply({ error: "ADMIN_ONLY" }, 403);

    const body = await req.json().catch(() => ({}));
    const conversationId = String(body.conversation_id ?? "");
    const text = String(body.text ?? "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(conversationId)) return reply({ error: "INVALID_CONVERSATION" }, 400);
    if (!text || text.length > 4096) return reply({ error: "INVALID_MESSAGE", max_length: 4096 }, 400);

    const { data: conversation, error: conversationError } = await admin.from("whatsapp_conversations")
      .select("id,wa_id,phone_number_id,display_phone_number").eq("id", conversationId).maybeSingle();
    if (conversationError || !conversation) return reply({ error: "CONVERSATION_NOT_FOUND" }, 404);

    const configuredPhoneId = Deno.env.get("META_WHATSAPP_PHONE_NUMBER_ID") ?? "862685676923787";
    const configuredBusinessNumber = (Deno.env.get("META_WHATSAPP_BUSINESS_NUMBER") ?? "201288089942").replace(/\D/g, "");
    if (String(conversation.phone_number_id) !== configuredPhoneId ||
        String(conversation.display_phone_number ?? "").replace(/\D/g, "") !== configuredBusinessNumber) {
      return reply({ error: "NOT_BUSINESS_NUMBER", message: "Messages may only be sent from the configured M&A business number." }, 409);
    }

    const { data: latestInbound } = await admin.from("whatsapp_messages")
      .select("occurred_at").eq("conversation_id", conversationId).eq("direction", "inbound")
      .order("occurred_at", { ascending: false }).limit(1).maybeSingle();
    if (!latestInbound?.occurred_at || Date.now() - new Date(latestInbound.occurred_at).getTime() > 24 * 60 * 60 * 1000) {
      return reply({ error: "WHATSAPP_WINDOW_CLOSED", message: "The 24-hour customer service window has expired. Use an approved WhatsApp template." }, 409);
    }

    const token = Deno.env.get("META_WHATSAPP_ACCESS_TOKEN");
    const apiVersion = Deno.env.get("META_GRAPH_API_VERSION") ?? "v27.0";
    if (!token) return reply({ error: "WHATSAPP_NOT_CONFIGURED" }, 503);

    const response = await fetch(`https://graph.facebook.com/${apiVersion}/${configuredPhoneId}/messages`, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: String(conversation.wa_id),
        type: "text",
        text: { preview_url: false, body: text },
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("WhatsApp send failed", response.status, JSON.stringify(result));
      return reply({ error: "META_SEND_FAILED", meta_status: response.status, details: result?.error?.message ?? "Meta rejected the message." }, 502);
    }
    const wamid = String(result?.messages?.[0]?.id ?? "");
    if (!wamid) return reply({ error: "META_MESSAGE_ID_MISSING" }, 502);

    const now = new Date().toISOString();
    const { error: insertError } = await admin.from("whatsapp_messages").insert({
      conversation_id: conversationId, wamid, direction: "outbound",
      message_type: "text", body: text, status: "sent", raw_payload: result, occurred_at: now,
    });
    if (insertError) console.error("Sent WhatsApp message log failed:", insertError.message);
    await admin.from("whatsapp_conversations").update({
      last_message_at: now, last_message_preview: text.slice(0, 500), updated_at: now,
    }).eq("id", conversationId);
    return reply({ success: true, wamid, logged: !insertError });
  } catch (error) {
    console.error("whatsapp-send error", error);
    return reply({ error: "INTERNAL_ERROR" }, 500);
  }
});