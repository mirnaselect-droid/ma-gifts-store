const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "METHOD_NOT_ALLOWED" }), { status: 405, headers: corsHeaders });
  return new Response(JSON.stringify({
    success: false,
    error: "AUTOMATIC_WHATSAPP_DISABLED",
    message: "WhatsApp messages are sent manually from the store admin inbox.",
  }), { status: 200, headers: corsHeaders });
});
