import { useMemo, useState } from 'react'
import { ArrowLeft, CheckCircle2, Copy, ExternalLink, Landmark, CreditCard, MessageCircle, Smartphone, Wallet } from 'lucide-react'
import { supabase } from './lib/supabase'
import { ui } from './locale'

type Props = { locale:string; order: any; settings: any; onComplete: () => void; onBack: () => void }
type Method = 'instapay' | 'orange_cash' | 'bank_transfer'

export default function PaymentPage({ locale, order, settings, onComplete, onBack }: Props) {
  const [method, setMethod] = useState<Method | ''>('')
  const [paymentAmount, setPaymentAmount] = useState(String(order?.deposit_required && Number(order?.deposit_amount) > 0 ? order.deposit_amount : order?.total || ''))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState('')
  const [receiptPath, setReceiptPath] = useState('')
  const [receiptName, setReceiptName] = useState('')
  const [receiptBusy, setReceiptBusy] = useState(false)
  const payments = settings?.payments || {}
  const wallets = settings?.wallets || {}
  const walletMethods = useMemo(() => {
    const all: { id: Method; title: string; numbers: string[] }[] = [
      { id: 'orange_cash', title: ui(locale,'المحافظ الإلكترونية'), numbers: wallets.orange_cash_numbers?.length ? wallets.orange_cash_numbers : [wallets.orange_cash].filter(Boolean) },
    ]
    return all
  }, [wallets, locale])
  const instapayReady = payments.instapay_enabled !== false && !!(payments.instapay_handle || payments.instapay_url || payments.instapay_handles?.length)
  const bankReady = !!payments.bank_account_number
  const selectedWallet = walletMethods.find(x => x.id === method)
  const totalAmount = Number(order?.total || 0)
  const amount = Number(paymentAmount || 0).toLocaleString('en-US')
  const requiredNow = Number(order?.deposit_required ? order?.deposit_amount : order?.total) || 0
  const businessWhatsapp = String(settings?.contact?.whatsapp || '').replace(/\D/g, '')
  const copyValue = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(key)
      window.setTimeout(() => setCopied(''), 1800)
    } catch {
      setMessage(ui(locale,"تعذر النسخ تلقائيًا. اضغطوا مطولًا على الرقم لنسخه."))
    }
  }
  const handleReceiptChange = async (file?: File) => {
    setMessage('')
    setReceiptPath('')
    setReceiptName('')
    if (!file) return
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) { setMessage(ui(locale,"ارفعوا صورة بصيغة JPG أو PNG أو WEBP.")); return }
    if (file.size < 128 || file.size > 5 * 1024 * 1024) { setMessage(ui(locale,"حجم صورة الإيصال لازم يكون مناسبًا وبحد أقصى 5 ميجابايت.")); return }
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
    const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
    const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47 && header[4] === 0x0d && header[5] === 0x0a && header[6] === 0x1a && header[7] === 0x0a
    const isWebp = String.fromCharCode(...header.slice(0,4)) === 'RIFF' && String.fromCharCode(...header.slice(8,12)) === 'WEBP'
    if (!isJpeg && !isPng && !isWebp) { setMessage(ui(locale,"الملف المرفوع مش صورة سليمة بالصيغة المطلوبة. ارفعوا صورة إيصال أصلية وواضحة.")); return }
    if (!supabase || !order?.id) { setMessage(ui(locale,"تعذر الاتصال بالمتجر.")); return }
    setReceiptBusy(true)
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
      const user = sessionData.session?.user
      if (sessionError || !user) throw new Error(ui(locale,"سجّلوا الدخول بالحساب قبل رفع إيصال التحويل."))
      const extension = file.type === 'image/jpeg' ? 'jpg' : file.type === 'image/png' ? 'png' : 'webp'
      const path = user.id + '/' + order.id + '/' + crypto.randomUUID() + '.' + extension
      const { error } = await supabase.storage.from('payment-receipts').upload(path, file, { contentType: file.type, upsert: false })
      if (error) throw error
      setReceiptPath(path)
      setReceiptName(file.name)
    } catch (err) {
      setMessage(err instanceof Error ? err.message : ui(locale,"تعذر رفع صورة الإيصال. حاولي مرة أخرى."))
    } finally { setReceiptBusy(false) }
  }
  const handleComplete = async () => {
    setMessage('')
    if (!supabase || !order?.id) { setMessage(ui(locale,'تعذر الاتصال بالمتجر. حاولي مرة أخرى.')); return }
    if (!method) { setMessage(ui(locale,'اختاروا طريقة الدفع أولًا.')); return }
    if (!receiptPath) { setMessage(ui(locale,"ارفعوا صورة إيصال التحويل قبل إرسال إثبات الدفع.")); return }
    setBusy(true)
    try {
      const { error } = await supabase.functions.invoke('submit-payment', { body: { order_id: order.id, payment_method: method, payment_receipt_path: receiptPath, payment_amount: Number(paymentAmount) } })
      if (error) {
        let detail = ''
        try { const response = (error as any).context as Response | undefined; if (response) detail = String((await response.clone().json())?.error || '') } catch {}
        const messages: Record<string, string> = {
          PAYMENT_METHOD_UNAVAILABLE: ui(locale,'طريقة الدفع دي لسه بيانات الاستلام الخاصة بيها مش مكتملة.'),
          ORDER_NOT_FOUND: ui(locale,"مش قادرين نربط الطلب بالحساب. سجّلوا الدخول بالحساب اللي اتعمل منه الطلب."),
          PAYMENT_ALREADY_CLOSED: ui(locale,"حالة الدفع للطلب ده اتقفلت بالفعل."),
          ORDER_CANCELLED: ui(locale,"الطلب ده ملغي بالفعل. تواصلوا مع المتجر للمساعدة."),
          RECEIPT_NOT_FOUND: ui(locale,"صورة الإيصال مش موجودة. ارفعوها مرة تانية."),
          PAYMENT_AMOUNT_MISMATCH: ui(locale,"يرجى مراجعة مبلغ التحويل؛ لازم يكون أكبر من صفر ومايزيدش عن المبلغ المتبقي على الطلب."),
          INVALID_RECEIPT: ui(locale,"بيانات صورة الإيصال غير صحيحة. ارفعوا الصورة مرة تانية."),
          INVALID_RECEIPT_IMAGE: ui(locale,"ملف الإيصال مش صورة سليمة أو اتغيرت صيغته. ارفعوا صورة أصلية وواضحة بصيغة JPG أو PNG أو WEBP."),
        }
        throw new Error(messages[detail] || ui(locale,"تعذر تسجيل تأكيدك. حاولي مرة أخرى."))
      }
      onComplete()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : ui(locale,"حصل خطأ أثناء تسجيل التأكيد."))
    } finally { setBusy(false) }
  }
  return <div className="ma-payment-page" dir={locale.startsWith("ar")?"rtl":"ltr"}>
    <header className="ma-payment-header"><a href="/" onClick={e => { e.preventDefault(); onBack() }}>M&amp;A Gifts ♡</a><span>Made with Love</span></header>
    <main className="ma-payment-content">
      <div className="ma-payment-intro"><span>{ui(locale,'الخطوة 2 · الدفع')}</span><h1>{ui(locale,'اختاروا طريقة الدفع')}</h1><p>{ui(locale,"حوّلوا المبلغ مباشرة إلى حساب أو محفظة المتجر. بعد التحويل، ارفعوا صورة الإيصال هنا. هيتسجل الإيصال مع رقم الطلب وتفاصيله في لوحة الإدارة لمراجعته قبل اعتماد الدفع.")}</p></div>
      <section className="ma-payment-summary"><div><small>{ui(locale,'رقم الطلب')}</small><strong>{order?.order_number || '—'}</strong></div><div><small>{ui(locale,'المبلغ المطلوب تحويله')}</small><strong>{amount} {order?.currency || 'EGP'}</strong></div></section>
      <section className="ma-payment-form">
        <h2>{ui(locale,"طريقة التحويل")}</h2>
        <div className="ma-payment-options">
          {instapayReady ? <button type="button" className={method === 'instapay' ? 'selected' : ''} onClick={() => setMethod('instapay')}><Smartphone/><span><b>InstaPay</b><small>{ui(locale,"رابط مباشر لحساب المتجر")}</small></span><i >{method === 'instapay' ? '✓' : ''}</i></button> : <div className="ma-payment-disabled"><Smartphone/><span><b>InstaPay</b><small>{ui(locale,"بيانات الاستلام غير مكتملة")}</small></span><i>{ui(locale,"غير متاح")}</i></div>}
          {walletMethods.map(w => w.numbers.length ? <button type="button" key={w.id} className={method === w.id ? 'selected' : ''} onClick={() => setMethod(w.id)}><Wallet/><span><b>{w.title}</b><small>{ui(locale,"تحويل مباشر لأي محفظة مصرية")}</small></span><i>{method === w.id ? '✓' : ''}</i></button> : <div className="ma-payment-disabled" key={w.id}><Wallet/><span><b>{w.title}</b><small>{ui(locale,"أضيفوا رقم المحفظة من لوحة التحكم")}</small></span><i>{ui(locale,'غير مفعّل')}</i></div>)}
          {bankReady ? <button type="button" className={method === 'bank_transfer' ? 'selected' : ''} onClick={() => setMethod('bank_transfer')}><Landmark/><span><b>{ui(locale,'تحويل بنكي')}</b><small>{ui(locale,'تحويل مباشر للحساب')}</small></span><i>{method === 'bank_transfer' ? '✓' : ''}</i></button> : <div className="ma-payment-disabled"><Landmark/><span><b>{ui(locale,'تحويل بنكي')}</b><small>{ui(locale,'بيانات الحساب البنكي لم تكتمل بعد')}</small></span><i>{ui(locale,'غير مفعّل')}</i></div>}
          <div className="ma-payment-disabled" aria-disabled="true"><CreditCard/><span><b>{ui(locale,'بطاقة بنكية')}</b><small>{ui(locale,'قريبًا — قيد التفعيل من خلال وسيلة دفع آمنة')}</small></span><i>{ui(locale,'قريبًا')}</i></div>
        </div>
        {method && <section className="ma-payment-destination">
          <h3>{ui(locale,"حوّلوا المبلغ ده")}</h3>
          <strong className="ma-payment-amount">{amount} {order?.currency || 'EGP'}</strong>
          {method === 'instapay' && <><p>{ui(locale,"اضغطوا على الرابط لفتح InstaPay واتبعوا خطوات التحويل. راجعوا المبلغ قبل التأكيد داخل التطبيق.")}</p>{payments.instapay_url && <a className="ma-payment-open-link" href={payments.instapay_url} target="_blank" rel="noreferrer"><ExternalLink size={16}/>{ui(locale,'فتح رابط InstaPay')}</a>}{(payments.instapay_handles || [payments.instapay_handle]).filter(Boolean).map((handle: string, i: number) => <div className="ma-payment-copy-row" key={i}><strong>{handle}</strong><button type="button" onClick={() => copyValue(handle,'ipa'+i)}><Copy size={14}/ >{copied==='ipa'+i?ui(locale,'تم النسخ'):ui(locale,'نسخ المعرّف')}</button></div>)}</>}
          {selectedWallet && <><p>{ui(locale,"انسخوا رقم المحفظة، وبعدها افتحوا تطبيق المحفظة المناسب واختاروا تحويل أموال. تقدروا تحوّلوا من أي محفظة مصرية للرقم ده.")}</p>{selectedWallet.numbers.map((n, i) => <div className="ma-payment-copy-row" key={i}><strong>{n}</strong><button type="button" onClick={() => copyValue(n,'wallet'+i)}><Copy size={14}/ >{copied==='wallet'+i?ui(locale,'تم النسخ'):ui(locale,'نسخ الرقم')}</button></div>)}</>}
          <div className="ma-payment-amount-entry" style={{margin:'16px 0',padding:14,border:'1px solid #d8c7ce',borderRadius:12}}><label htmlFor="ma-payment-amount" style={{display:'block',fontWeight:700,marginBottom:8}}>{ui(locale,"المبلغ اللي تم تحويله فعليًا")} ({order?.currency || 'EGP'})</label><input id="ma-payment-amount" type="number" min="0.01" max={Math.max(0,totalAmount-Number(order?.payment_amount_confirmed||0))} step="0.01" required value={paymentAmount} readOnly={!order?.deposit_required} onChange={e=>setPaymentAmount(e.target.value)} style={{width:'100%',padding:12,border:'1px solid #cdbbc3',borderRadius:8}}/><small>{order?.deposit_required?ui(locale,"اكتبوا مبلغ الدفعة الفعلية. سيظل الطلب دون تجهيز حتى سداد واعتماد كامل المبلغ المتبقي."):ui(locale,"يلزم تحويل إجمالي قيمة الطلب بالكامل قبل بدء التجهيز.")}</small></div>
          {method === 'bank_transfer' && <><p>{ui(locale,"بيانات الحساب البنكي:")}</p>{payments.bank_account_name && <strong>{ui(locale,"اسم صاحب الحساب:")} {payments.bank_account_name}</strong>}<strong>{ui(locale,"رقم الحساب:")} {payments.bank_account_number}</strong>{payments.bank_name && <strong>{ui(locale,"البنك:")} {payments.bank_name}</strong>}{payments.iban && <strong>IBAN: {payments.iban}</strong>}</>}
          <div className="ma-payment-receipt" style={{margin:'18px 0',padding:16,border:'1px solid #d8c7ce',borderRadius:14,background:'#fffafc'}}>
            <h3 style={{marginTop:0}}>{ui(locale,"إرفاق صورة إيصال التحويل")} <span style={{color:'#a33'}}>*</span></h3>
            <p>{ui(locale,"ارفعوا صورة واضحة للتحويل علشان نراجع الدفع. الصورة هتظهر بشكل خاص في لوحة إدارة المتجر.")}</p>
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={receiptBusy || busy} onChange={e=>handleReceiptChange(e.target.files?.[0])} />
            {receiptBusy && <p role="status">{ui(locale,"جاري رفع صورة الإيصال…")}</p>}
            {receiptPath && <p role="status" style={{color:'#28734b'}}>✓ {ui(locale,"تم رفع الإيصال:")} {receiptName}</p>}
          </div>
          <div className="ma-payment-steps"><b>{ui(locale,"بعد التحويل:")}</b><ol><li>{ui(locale,"تأكدوا إن المبلغ مطابق للدفعة المطلوبة الموضحة أعلى الصفحة.")}</li><li>{ui(locale,"ارفعوا صورة إيصال التحويل في الخانة المخصصة فوق.")}</li><li>{ui(locale,"اضغطوا «إرسال إثبات التحويل» بعد رفع الإيصال.")}</li><li>{ui(locale,"هنراجع وصول المبلغ عندنا ونأكد الدفع.")}</li></ol></div>
          {businessWhatsapp && <a className="ma-payment-open-link" href={'https://wa.me/'+businessWhatsapp+'?text='+encodeURIComponent('مرحبًا فريق M&A Gifts ❤️، تم إنشاء طلب جديد وأرغب في إرسال إثبات التحويل.\\nرقم الطلب: '+(order?.order_number||'')+'\\nالاسم: '+(order?.customer_name||'')+'\\nرقم العميل: '+(order?.customer_phone||'')+'\\nالمحافظة/المدينة: '+(order?.city||'')+'\\nالعنوان: '+(order?.shipping_address||'')+'\\nالمبلغ: '+amount+' '+(order?.currency||'EGP')+'\\n'+ui(locale,"طريقة التحويل")+': '+({instapay:'InstaPay',orange_cash:'المحافظ الإلكترونية',bank_transfer:'تحويل بنكي'} as Record<string,string>)[method]+'. سأرفق صورة الإيصال هنا للمراجعة.')} target="_blank" rel="noreferrer"><MessageCircle size={16}/> {ui(locale,"إرسال تفاصيل الطلب إلى واتساب")}</a>}
        </section>}
        {message && <p className="ma-payment-message" role="alert">{message}</p>}
        <button className="ma-payment-submit" disabled={busy || receiptBusy || !method || !receiptPath} onClick={handleComplete}>{busy ? ui(locale,"جاري تسجيل التأكيد…") : ui(locale,'إرسال إثبات التحويل')}</button>
        <p className="ma-payment-note">{ui(locale,"إرسال الإيصال بيسجل طلب مراجعة التحويل فقط، ومش معناه اعتماد الدفع أو خصم أي مبلغ من حسابك. تأكيد الدفع النهائي بيتم بعد مراجعة وصول المبلغ للمتجر.")}</p>
      </section>
      <p className="ma-payment-footnote"><CheckCircle2/> {ui(locale,"تم رفع صورة الإيصال وربطها برقم الطلب. الدفع يظل قيد المراجعة لحد ما نتأكد من وصول المبلغ.")}</p><p className="ma-payment-footnote" role="note">{ui(locale,'سياسة الطلبات: لا يتوفر الاستبدال أو الاسترجاع الاختياري بعد تأكيد وتجهيز الطلب، مع الحفاظ الكامل على أي حقوق قانونية إلزامية لا يجوز التنازل عنها. يرجى مراجعة السياسات والأسئلة الشائعة قبل إتمام الدفع.')} <a href="/policies">{ui(locale,'السياسات والأسئلة الشائعة')}</a></p>
      <button className="ma-payment-back" onClick={onBack}><ArrowLeft/>{ui(locale,'الرجوع للمتجر')}</button>
    </main>
    <footer>M&amp;A Gifts · Made with Love, Just for You ♡</footer>
  </div>
}
