import { createClient } from "npm:@supabase/supabase-js@2";

const VERIFY_TOKEN = "ma_gifts_meta_verify_7f3c9a2e6b1d4f80a5c7e9b2d6f1a438";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function verifyMetaSignature(rawBody: string, signature: string, appSecret: string) {
  if (!signature.startsWith("sha256=")) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(appSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  const expected = "sha256=" + Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
  if (signature.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= signature.charCodeAt(i) ^ expected.charCodeAt(i);
  return mismatch === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "GET") {
    const url = new URL(req.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    if (mode === "subscribe" && token === VERIFY_TOKEN && challenge) {
      return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
    }
    return new Response("Forbidden", { status: 403 });
  }

  if (req.method === "POST") {
    const appSecret = Deno.env.get("META_APP_SECRET");
    if (!appSecret) return json({ error: "WEBHOOK_NOT_CONFIGURED", detail: "META_APP_SECRET is missing" }, 503);

    const rawBody = await req.text();
    const signature = req.headers.get("x-hub-signature-256") ?? "";
    if (!(await verifyMetaSignature(rawBody, signature, appSecret))) {
      return json({ error: "INVALID_SIGNATURE" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const serviceKey = secretKeys.default;
    if (!supabaseUrl || !serviceKey) return json({ error: "SERVER_CONFIGURATION_ERROR" }, 500);

    let payload: any;
    try { payload = JSON.parse(rawBody); }
    catch { return json({ error: "INVALID_JSON" }, 400); }

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { error: rawInsertError } = await supabase.from("whatsapp_webhook_events").insert({
      event_type: "whatsapp_webhook",
      payload
    });
    if (rawInsertError) {
      console.error("Webhook event persistence failed:", rawInsertError.message);
      return json({ error: "EVENT_STORE_FAILED" }, 500);
    }

    const statusRows: Array<{ event_type: string; payload: unknown }> = [];
    for (const entry of (Array.isArray(payload?.entry) ? payload.entry : [])) {
      for (const change of (Array.isArray(entry?.changes) ? entry.changes : [])) {
        if (change?.field !== "messages") continue;
        const value = change?.value ?? {};
        const phoneNumberId = String(value?.metadata?.phone_number_id ?? "");
        const displayPhoneNumber = String(value?.metadata?.display_phone_number ?? "");
        for (const message of (Array.isArray(value?.messages) ? value.messages : [])) {
          const waId = String(message?.from ?? "");
          if (!waId || !phoneNumberId || !message?.id) continue;
          const contact = (Array.isArray(value?.contacts) ? value.contacts : []).find((item: any) => String(item?.wa_id ?? "") === waId);
          const customerName = String(contact?.profile?.name ?? "");
          const messageType = String(message?.type ?? "unknown");
          const body = messageType === "text" ? String(message?.text?.body ?? "") :
            messageType === "button" ? String(message?.button?.text ?? "") :
            messageType === "interactive" ? String(message?.interactive?.button_reply?.title ?? message?.interactive?.list_reply?.title ?? "") :
            messageType === "image" ? String(message?.image?.caption ?? "[صورة]") :
            messageType === "document" ? String(message?.document?.caption ?? "[مستند]") :
            messageType === "video" ? String(message?.video?.caption ?? "[فيديو]") :
            messageType === "audio" ? "[رسالة صوتية]" :
            messageType === "sticker" ? "[ملصق]" : "[" + messageType + "]";
          const mediaId = message?.[messageType]?.id ? String(message[messageType].id) : null;
          const occurredAt = Number(message?.timestamp) > 0 ? new Date(Number(message.timestamp) * 1000).toISOString() : new Date().toISOString();
          const { data: conversation, error: conversationError } = await supabase
            .from("whatsapp_conversations")
            .upsert({
              wa_id: waId, phone_number_id: phoneNumberId,
              display_phone_number: displayPhoneNumber || null,
              customer_name: customerName || null,
              last_message_at: occurredAt, last_message_preview: body.slice(0, 500),
              unread_count: 1, updated_at: new Date().toISOString()
            }, { onConflict: "wa_id,phone_number_id", ignoreDuplicates: true })
            .select("id,unread_count").maybeSingle();
          let conversationId = conversation?.id ?? null;
          if (!conversationId) {
            const { data: existing, error: lookupError } = await supabase.from("whatsapp_conversations")
              .select("id,unread_count").eq("wa_id", waId).eq("phone_number_id", phoneNumberId).maybeSingle();
            if (lookupError || !existing) {
              console.error("WhatsApp conversation lookup failed:", lookupError?.message);
              continue;
            }
            conversationId = existing.id;
            await supabase.from("whatsapp_conversations").update({
              customer_name: customerName || undefined,
              display_phone_number: displayPhoneNumber || undefined,
              last_message_at: occurredAt, last_message_preview: body.slice(0, 500),
              unread_count: Number(existing.unread_count ?? 0) + 1, updated_at: new Date().toISOString()
            }).eq("id", conversationId);
          }
          const { error: messageInsertError } = await supabase.from("whatsapp_messages").upsert({
            conversation_id: conversationId, wamid: String(message.id), direction: "inbound",
            message_type: messageType, body, media_id: mediaId, status: "received",
            raw_payload: message, occurred_at: occurredAt
          }, { onConflict: "wamid", ignoreDuplicates: true });
          if (messageInsertError) console.error("WhatsApp inbound message persistence failed:", messageInsertError.message);

          // Owner-only notification for new inbound WhatsApp messages; never replies to the customer.
          if (false && !messageInsertError && phoneNumberId === (Deno.env.get("META_WHATSAPP_PHONE_NUMBER_ID") ?? "862685676923787")) {
            const { data: ownerSetting } = await supabase.from("store_settings")
              .select("value").eq("key", "owner_notifications").maybeSingle();
            const cfg = (ownerSetting?.value ?? {}) as Record<string, unknown>;
            const ownerPhone = String(cfg.owner_private_phone ?? cfg.personal_whatsapp ?? "").replace(/\D/g, "");
            const accessToken = Deno.env.get("META_WHATSAPP_ACCESS_TOKEN");
            if (ownerPhone && accessToken && ownerPhone !== waId) {
              try {
                const apiVersion = Deno.env.get("META_GRAPH_API_VERSION") ?? "v27.0";
                const response = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
                  method: "POST",
                  headers: { "Authorization": `Bearer ${accessToken}`, "Content-Type": "application/json" },
                  body: JSON.stringify({
                    messaging_product: "whatsapp", recipient_type: "individual", to: ownerPhone,
                    type: "template",
                    template: { name: "new_incoming_message_alert", language: { code: "ar" },
                      components: [{ type: "body", parameters: [
                        { type: "text", text: customerName || "عميل" },
                        { type: "text", text: waId },
                        { type: "text", text: occurredAt },
                        { type: "text", text: body.slice(0, 900) || "[" + messageType + "]" }
                      ] }]
                    }
                  })
                });
                const result = await response.json().catch(() => ({}));
                if (!response.ok) console.error("Owner inbound WhatsApp alert failed", response.status, JSON.stringify(result));
                else console.info("Owner inbound WhatsApp alert accepted", { message_id: result?.messages?.[0]?.id ?? null });
              } catch (alertError) {
                console.error("Owner inbound WhatsApp alert exception", alertError);
              }
            }
          }

          // Safe FAQ auto-replies: only the registered M&A business number can send.
          if (!messageInsertError && phoneNumberId === (Deno.env.get("META_WHATSAPP_PHONE_NUMBER_ID") ?? "862685676923787")) {
            const { data: ownerSetting } = await supabase.from("store_settings")
              .select("value").eq("key", "owner_notifications").maybeSingle();
            const botSettings = (ownerSetting?.value ?? {}) as Record<string, unknown>;
            if (false && botSettings.auto_reply_enabled === true && botSettings.customer_messages_mode === "auto_faq") {
              const { data: storefrontSetting } = await supabase.from("store_settings")
                .select("value").eq("key", "storefront").maybeSingle();
              const storefront = (storefrontSetting?.value ?? {}) as Record<string, any>;
              const content = storefront.content ?? {};
              const normalized = body.toLowerCase().replace(/[ًٌٍَُِّْـ]/g, "").trim();
              const has = (...terms: string[]) => terms.some(term => normalized.includes(term));
              let autoReply = "";
              if (messageType === "text" && has("مرحبا","مرحباً","السلام عليكم","سلام","هاي","هلا","hello","hi","hey","good morning")) {
                autoReply = "أهلًا بيك في M&A Gifts ❤️\nMade with Love, Just for You.\nتحب نساعدك في اختيار هدية، أو تعرف تفاصيل منتج، أو تسأل عن الدفع والشحن؟";
              } else if (messageType === "text" && has("شحن","توصيل","delivery","shipping","وصل")) {
                autoReply = String(content.faq_shipping_a_ar ?? "رسوم الشحن ومدة التوصيل بتختلف حسب المنطقة، وبتظهر قبل تأكيد الطلب.");
              } else if (messageType === "text" && has("دفع","الدفع","فلوس","تحويل","انستا","instapay","فودافون كاش","اورنج كاش","عند الاستلام","cod")) {
                autoReply = String(content.faq_payment_a_ar ?? "الدفع متاح مقدمًا، ولا يتوفر الدفع عند الاستلام. فريقنا يقدر يوضح لك طرق الدفع المتاحة.");
              } else if (messageType === "text" && has("استرجاع","استبدال","ارجاع","إرجاع","refund","return","returns")) {
                autoReply = String(content.policy_returns_ar ?? "لو فيه مشكلة في المنتج، ابعتلنا رقم الطلب وصور واضحة، وفريقنا هيراجع الحالة.");
              } else if (messageType === "text" && has("تجهيز","مدة","موعد","استلام","تحضير","prepare","ready")) {
                autoReply = String(content.policy_shipping_ar ?? "يبدأ التجهيز بعد سداد واعتماد كامل قيمة الطلب، والمدة التقديرية بتتأكد حسب تفاصيل الطلب.");
              } else {
                // Avoid repeatedly auto-acknowledging free-form questions; one handoff notice per 12 hours.
                const since = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
                const { data: recentBotReply } = await supabase.from("whatsapp_auto_reply_log")
                  .select("id").eq("conversation_id", conversationId).gte("created_at", since).limit(1).maybeSingle();
                if (!recentBotReply) autoReply = "شكرًا لرسالتك ❤️ وصلنا استفسارك، وفريق M&A Gifts هيراجعه ويرد عليك في أقرب وقت. لو استفسارك بخصوص طلب قائم، ابعتلنا رقم الطلب من فضلك.";
              }

              if (autoReply) {
                const { data: queuedReply } = await supabase.from("whatsapp_auto_reply_log").insert({
                  inbound_wamid: String(message.id), conversation_id: conversationId,
                  reply_body: autoReply, status: "queued"
                }).select("id").maybeSingle();
                if (queuedReply?.id) {
                  const token = Deno.env.get("META_WHATSAPP_ACCESS_TOKEN");
                  const apiVersion = Deno.env.get("META_GRAPH_API_VERSION") ?? "v27.0";
                  const businessNumber = (Deno.env.get("META_WHATSAPP_BUSINESS_NUMBER") ?? "201288089942").replace(/\D/g, "");
                  if (token && displayPhoneNumber.replace(/\D/g, "") === businessNumber) {
                    try {
                      const sendResponse = await fetch(`https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`, {
                        method: "POST",
                        headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
                        body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to: waId, type: "text", text: { preview_url: false, body: autoReply } })
                      });
                      const sendResult = await sendResponse.json().catch(() => ({}));
                      const outboundWamid = String(sendResult?.messages?.[0]?.id ?? "");
                      if (sendResponse.ok && outboundWamid) {
                        const sentAt = new Date().toISOString();
                        await supabase.from("whatsapp_auto_reply_log").update({ status: "sent", meta_message_id: outboundWamid, sent_at: sentAt }).eq("id", queuedReply.id);
                        await supabase.from("whatsapp_messages").insert({
                          conversation_id: conversationId, wamid: outboundWamid, direction: "outbound",
                          message_type: "text", body: autoReply, status: "sent",
                          raw_payload: { auto_reply: true, inbound_wamid: String(message.id), meta_response: sendResult },
                          occurred_at: sentAt
                        });
                        await supabase.from("whatsapp_conversations").update({
                          last_message_at: sentAt, last_message_preview: autoReply.slice(0, 500), updated_at: sentAt
                        }).eq("id", conversationId);
                      } else {
                        await supabase.from("whatsapp_auto_reply_log").update({
                          status: "failed", error_detail: JSON.stringify(sendResult?.error ?? sendResult).slice(0, 2000)
                        }).eq("id", queuedReply.id);
                        console.error("M&A FAQ auto-reply failed:", sendResponse.status, JSON.stringify(sendResult));
                      }
                    } catch (sendError) {
                      await supabase.from("whatsapp_auto_reply_log").update({
                        status: "failed", error_detail: String(sendError).slice(0, 2000)
                      }).eq("id", queuedReply.id);
                      console.error("M&A FAQ auto-reply exception:", sendError);
                    }
                  } else {
                    await supabase.from("whatsapp_auto_reply_log").update({
                      status: "failed", error_detail: token ? "Business number mismatch" : "META_WHATSAPP_ACCESS_TOKEN missing"
                    }).eq("id", queuedReply.id);
                  }
                }
              }
            }
          }
        }
        for (const status of (Array.isArray(value?.statuses) ? value.statuses : [])) {
          const normalizedStatus = String(status?.status ?? "unknown").toLowerCase();
          if (status?.id && ["sent","delivered","read","failed"].includes(normalizedStatus)) {
            const { error: messageStatusError } = await supabase.from("whatsapp_messages")
              .update({ status: normalizedStatus, error_detail: normalizedStatus === "failed" ? JSON.stringify(status?.errors ?? []) : null })
              .eq("wamid", String(status.id));
            if (messageStatusError) console.error("WhatsApp message status update failed:", messageStatusError.message);
          }
          statusRows.push({
            event_type: "whatsapp_status_" + normalizedStatus,
            payload: {
              waba_id: entry?.id ?? null,
              phone_number_id: value?.metadata?.phone_number_id ?? null,
              display_phone_number: value?.metadata?.display_phone_number ?? null,
              status
            }
          });
        }
      }
    }

    if (statusRows.length > 0) {
      const { error: statusInsertError } = await supabase.from("whatsapp_webhook_events").insert(statusRows);
      if (statusInsertError) {
        console.error("WhatsApp status persistence failed:", statusInsertError.message);
        return json({ error: "STATUS_STORE_FAILED" }, 500);
      }
    }

    return json({ received: true, forwarded: false, status_events_saved: statusRows.length });
  }

  return json({ error: "METHOD_NOT_ALLOWED" }, 405);
});