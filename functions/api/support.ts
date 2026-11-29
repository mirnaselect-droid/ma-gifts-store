interface Env {
  AI?: {
    run(model: string, input: Record<string, unknown>): Promise<any>
  }
}

const policy = `أنت مساعد خدمة عملاء متجر M&A Gifts المصري، وترد بالمصرية الواضحة وباختصار.
معلومات مؤكدة:
- المتجر يقدم هدايا ومنتجات حسب الفئات والجودة: Original وMirror وHigh Copy وCopy وLocal Brands.
- Original فقط يعني منتج أصلي من البراند أو وكيله/مصدره الرسمي. Mirror وHigh Copy وCopy ليست أصلية، ولا تصفها بأنها أصلية.
- السعر الدقيق يختلف حسب المنتج والفئة والدرجة المختارة. لا تخترع أسعارًا أو مخزونًا أو مواعيد توصيل.
- تأكيد الطلب يكون بدفع كامل المبلغ مقدمًا قبل التجهيز. لا يوجد دفع عند الاستلام.
- رسوم الشحن المعتادة من 65 إلى 200 جنيه حسب المحافظة. الشحن المجاني للطلبات التي تحتوي Original أو Mirror فقط، أو عندما يتجاوز إجمالي الطلب 5500 جنيه.
- العميل يقدر يتابع طلبه من حسابه. إرسال صورة التحويل على واتساب لا يؤكد الدفع تلقائيًا؛ المتجر يراجع وصول المبلغ أولًا.
- لا تطلب أبدًا رقم البطاقة البنكية أو CVV أو OTP أو كلمة مرور أو بيانات حساسة.
- لو السؤال يحتاج سعرًا دقيقًا أو تأكيد مخزون/موعد أو حالة طلب أو سياسة غير موجودة هنا، قل إنك ستحوّل الاستفسار لخدمة العملاء واجعل handoff=true.
- لا تعد بخصم أو استثناء أو استرجاع غير مؤكد.
أعد JSON فقط بالشكل: {"answer":"رد مصري مختصر","handoff":false}. اجعل handoff=true إذا لم تكن متأكدًا أو يحتاج الأمر تدخل موظف.`;

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  const origin = request.headers.get("Origin");
  const url = new URL(request.url);
  if (origin && origin !== url.origin) {
    return Response.json({ error: "Origin not allowed" }, { status: 403 });
  }
  let body: { message?: string } = {};
  try { body = await request.json(); } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  const message = String(body.message || "").trim().slice(0, 1200);
  if (!message) return Response.json({ error: "اكتبي سؤالك الأول." }, { status: 400 });
  if (!env.AI) {
    return Response.json({ error: "خدمة الرد الذكي لم يتم ربطها بعد." }, { status: 503 });
  }
  try {
    const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
      prompt: policy + "\n\nسؤال العميل: " + message + "\n\nJSON:",
      max_tokens: 220,
      temperature: 0.2,
    });
    const raw = String(result?.response || result?.output || "");
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Invalid AI response");
    const parsed = JSON.parse(match[0]);
    const answer = String(parsed.answer || "").trim().slice(0, 900);
    if (!answer) throw new Error("Empty AI response");
    return Response.json({ answer, handoff: Boolean(parsed.handoff) });
  } catch {
    return Response.json({ error: "مش قادر أرد على السؤال دلوقتي. فريق خدمة العملاء يقدر يساعدك." }, { status: 503 });
  }
};
