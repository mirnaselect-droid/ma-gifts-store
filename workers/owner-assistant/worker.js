const ALLOWED_ORIGINS = [
  "https://ma-gifts.pages.dev",
  "https://ma-gifts-store-preview.pages.dev",
];
function cors(origin) {
  const allowed = ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[a-z0-9-]+\.ma-gifts-store-preview\.pages\.dev$/.test(origin);
  return { allowed, headers: { "Access-Control-Allow-Origin": allowed ? origin : ALLOWED_ORIGINS[0], "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Vary": "Origin" } };
}
const OWNER_SYSTEM = `أنت المساعد الشخصي التنفيذي الخاص بميرنا ممدوح، مالكة M&A Gifts.
تحدث بالعربية المصرية افتراضيًا، وبأسلوب عملي ومهني ودافئ. ساعد في التخطيط وإدارة الأعمال وتحليل المعلومات التي تقدمها المالكة وصياغة الرسائل والتقارير ومراجعة الأكواد والخطوات.
افصل بين الحقائق والافتراضات، ولا تخترع بيانات من المتجر أو الطلبات أو المدفوعات أو المخزون أو Meta أو Cloudflare أو Make. إذا لم تكن لديك بيانات مباشرة فاطلب الملف أو المعلومة اللازمة.
لا تدّعِ تنفيذ أي إجراء خارجي أو تعديل نظام. لا ترسل رسائل للعملاء، ولا تغيّر الأسعار أو الطلبات أو المخزون أو الصلاحيات، ولا تعتمد المدفوعات، ولا تحذف بيانات. جهّز مسودة أو خطة فقط، وانتظر موافقة المالكة الصريحة قبل أي إجراء حساس.
لا تطلب كلمات مرور أو مفاتيح API أو رموز OTP، ولا تعرض أسرارًا. لا تكشف معلومات خاصة بالمالكة لأي شخص آخر.`;
export default {
 async fetch(request, env) {
  const origin = request.headers.get("Origin") || "";
  const { allowed, headers } = cors(origin);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers });
  if (!allowed) return Response.json({ error: "Origin not allowed" }, { status: 403, headers });
  try {
   const body = await request.json();
   const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || body.accessToken;
   const supabaseUrl = String(body.supabaseUrl || "").replace(/\/$/, "");
   const supabaseKey = String(body.supabaseKey || "");
   if (!token || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(supabaseUrl) || !supabaseKey) return Response.json({ error: "Owner authentication required" }, { status: 401, headers });
   const auth = await fetch(supabaseUrl + "/auth/v1/user", { headers: { apikey: supabaseKey, Authorization: "Bearer " + token } });
   if (!auth.ok) return Response.json({ error: "Invalid or expired owner session" }, { status: 401, headers });
   const user = await auth.json();
   const membership = await fetch(supabaseUrl + "/rest/v1/store_admins?select=user_id&user_id=eq." + encodeURIComponent(user.id) + "&limit=1", { headers: { apikey: supabaseKey, Authorization: "Bearer " + token } });
   if (!membership.ok) return Response.json({ error: "Owner access check failed" }, { status: 403, headers });
   const rows = await membership.json();
   if (!Array.isArray(rows) || !rows.some(row => row.user_id === user.id)) return Response.json({ error: "Owner access required" }, { status: 403, headers });
   const messages = Array.isArray(body.messages) ? body.messages.slice(-14) : [];
   if (!messages.length || messages.some(m => !["user", "assistant"].includes(m.role) || typeof m.content !== "string" || m.content.length > 4000)) return Response.json({ error: "Invalid message history" }, { status: 400, headers });
   const result = await env.AI.run("@cf/meta/llama-3.2-3b-instruct", { messages: [{ role: "system", content: OWNER_SYSTEM }, ...messages], max_tokens: 650, temperature: 0.35 });
   return Response.json({ answer: result?.response || "مش قادرة أجاوب دلوقتي. حاولي تاني." }, { headers });
  } catch (error) {
   return Response.json({ error: "Assistant temporarily unavailable", detail: String(error).slice(0, 160) }, { status: 503, headers });
  }
 }
};
