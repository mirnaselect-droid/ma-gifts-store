import { useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, CheckCircle2, CreditCard, Landmark, Smartphone, Wallet } from 'lucide-react'
import { supabase } from './lib/supabase'

type Props = { order: any; settings: any; onComplete: () => void; onBack: () => void }
type Method = 'instapay' | 'orange_cash' | 'vodafone_cash' | 'etisalat_cash' | 'we_pay' | 'bank_transfer'

export default function PaymentPage({ order, settings, onComplete, onBack }: Props) {
  const [method, setMethod] = useState<Method | ''>('')
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const payments = settings?.payments || {}
  const wallets = settings?.wallets || {}
  const walletMethods = useMemo(() => {
    const all: { id: Method; title: string; numbers: string[] }[] = [
      { id: 'orange_cash', title: 'Orange Cash', numbers: wallets.orange_cash_numbers?.length ? wallets.orange_cash_numbers : [wallets.orange_cash].filter(Boolean) },
      { id: 'vodafone_cash', title: 'Vodafone Cash', numbers: wallets.vodafone_cash_numbers?.length ? wallets.vodafone_cash_numbers : [wallets.vodafone_cash].filter(Boolean) },
      { id: 'etisalat_cash', title: 'Etisalat Cash', numbers: wallets.etisalat_cash_numbers?.length ? wallets.etisalat_cash_numbers : [wallets.etisalat_cash].filter(Boolean) },
      { id: 'we_pay', title: 'WE Pay', numbers: wallets.we_pay_numbers?.length ? wallets.we_pay_numbers : [wallets.we_pay].filter(Boolean) },
    ]
    return all
  }, [wallets])
  const instapayReady = payments.instapay_enabled !== false && !!(payments.instapay_handle || payments.instapay_url || payments.instapay_handles?.length)
  const bankReady = !!payments.bank_account_number
  const selectedWallet = walletMethods.find(x => x.id === method)
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setMessage('')
    if (!supabase || !order?.id) { setMessage('تعذر الاتصال بالمتجر. حاولي مرة أخرى.'); return }
    if (!method) { setMessage('اختاري طريقة الدفع أولًا.'); return }
    if (reference.trim().length < 3) { setMessage('اكتبي الرقم المرجعي للتحويل أو رقم العملية.'); return }
    setBusy(true)
    try {
      const { error } = await supabase.functions.invoke('submit-payment', { body: { order_id: order.id, payment_method: method, payment_reference: reference.trim() } })
      if (error) {
        let detail = ''
        try { const response = (error as any).context as Response | undefined; if (response) detail = String((await response.clone().json())?.error || '') } catch {}
        const messages: Record<string, string> = {
          PAYMENT_METHOD_UNAVAILABLE: 'طريقة الدفع دي لسه بيانات الاستلام الخاصة بيها مش مكتملة.',
          ORDER_NOT_FOUND: 'مش قادرين نربط الطلب بحسابك. سجّلي الدخول بالحساب اللي عملتي منه الطلب.',
          INVALID_REFERENCE: 'اكتبي الرقم المرجعي للتحويل بشكل صحيح.',
          PAYMENT_ALREADY_CLOSED: 'حالة الدفع للطلب ده اتقفلت بالفعل.',
        }
        throw new Error(messages[detail] || 'تعذر تسجيل بيانات الدفع. راجعي البيانات وحاولي مرة أخرى.')
      }
      onComplete()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'حصل خطأ أثناء إرسال بيانات الدفع.')
    } finally { setBusy(false) }
  }
  return <div className="ma-payment-page" dir="rtl">
    <header className="ma-payment-header"><a href="/" onClick={e => { e.preventDefault(); onBack() }}>M&amp;A Gifts ♡</a><span>دفع آمن · Made with Love</span></header>
    <main className="ma-payment-content">
      <div className="ma-payment-intro"><span>STEP 2 · PAYMENT</span><h1>إتمام الدفع</h1><p>طلبك اتسجل. اختاري طريقة التحويل المناسبة، واتبعي بيانات الاستلام الخاصة بالمتجر.</p></div>
      <section className="ma-payment-summary"><div><small>رقم الطلب</small><strong>{order?.order_number || '—'}</strong></div><div><small>إجمالي الطلب</small><strong>{Number(order?.total || 0).toLocaleString('en-US')} {order?.currency || 'EGP'}</strong></div></section>
      <form className="ma-payment-form" onSubmit={handleSubmit}>
        <h2>اختاري طريقة الدفع</h2>
        <div className="ma-payment-options">
          {instapayReady ? <button type="button" className={method === 'instapay' ? 'selected' : ''} onClick={() => setMethod('instapay')}><Smartphone/><span><b>InstaPay</b><small>تحويل فوري</small></span><i>{method === 'instapay' ? '✓' : ''}</i></button> : <div className="ma-payment-disabled"><Smartphone/><span><b>InstaPay</b><small>بيانات الاستلام غير مكتملة</small></span><i>غير متاح</i></div>}
          {walletMethods.map(w => w.numbers.length ? <button type="button" key={w.id} className={method === w.id ? 'selected' : ''} onClick={() => setMethod(w.id)}><Wallet/><span><b>{w.title}</b><small>محفظة إلكترونية</small></span><i>{method === w.id ? '✓' : ''}</i></button> : <div className="ma-payment-disabled" key={w.id}><Wallet/><span><b>{w.title}</b><small>أضيفي رقم المحفظة من لوحة التحكم</small></span><i>غير مفعّل</i></div>)}
          {bankReady ? <button type="button" className={method === 'bank_transfer' ? 'selected' : ''} onClick={() => setMethod('bank_transfer')}><Landmark/><span><b>تحويل بنكي</b><small>تحويل مباشر للحساب</small></span><i>{method === 'bank_transfer' ? '✓' : ''}</i></button> : <div className="ma-payment-disabled"><Landmark/><span><b>تحويل بنكي</b><small>أضيفي بيانات الحساب البنكي من لوحة التحكم</small></span><i>غير مفعّل</i></div>}
          <div className="ma-payment-disabled"><CreditCard/><span><b>بطاقة بنكية · Visa / Mastercard</b><small>قريبًا — بعد ربط بوابة دفع إلكتروني معتمدة</small></span><i>غير متاح حاليًا</i></div>
        </div>
        {method && <section className="ma-payment-destination">
          <h3>بيانات التحويل</h3>
          {method === 'instapay' && <><p>حوّلي إجمالي الطلب إلى حساب InstaPay الخاص بالمتجر:</p><strong>{(payments.instapay_handles || [payments.instapay_handle]).filter(Boolean).join(' · ')}</strong>{payments.instapay_url && <a href={payments.instapay_url} target="_blank" rel="noreferrer">فتح رابط InstaPay</a>}</>}
          {selectedWallet && <><p>حوّلي إجمالي الطلب إلى أحد أرقام {selectedWallet.title} التالية:</p>{selectedWallet.numbers.map((n, i) => <strong key={i}>{n}</strong>)}</>}
          {method === 'bank_transfer' && <><p>بيانات الحساب البنكي:</p>{payments.bank_account_name && <strong>اسم صاحب الحساب: {payments.bank_account_name}</strong>}<strong>رقم الحساب: {payments.bank_account_number}</strong>{payments.bank_name && <strong>البنك: {payments.bank_name}</strong>}{payments.iban && <strong>IBAN: {payments.iban}</strong>}</>}
          <label>الرقم المرجعي للتحويل / رقم العملية<input required minLength={3} maxLength={120} value={reference} onChange={e => setReference(e.target.value)} placeholder="اكتبي رقم العملية الموجود في إيصال التحويل"/></label>
          <p className="ma-payment-note">اكتبي الرقم المرجعي فقط. لا تدخلي الرقم السري أو رمز OTP أو بيانات البطاقة الكاملة. تأكيد الدفع النهائي يتم بعد مراجعة التحويل.</p>
        </section>}
        {message && <p className="ma-payment-message" role="alert">{message}</p>}
        <button className="ma-payment-submit" disabled={busy || !method}>{busy ? 'جاري إرسال البيانات…' : 'إرسال بيانات الدفع وتأكيد الطلب'}</button>
      </form>
      <p className="ma-payment-footnote"><CheckCircle2/> بعد إرسال بيانات التحويل هتظهر حالة الدفع «بانتظار المراجعة» لحد ما نتحقق من وصول المبلغ.</p>
      <button className="ma-payment-back" onClick={onBack}><ArrowLeft/> الرجوع للمتجر</button>
    </main>
    <footer>M&amp;A Gifts · Made with Love, Just for You ♡</footer>
  </div>
}