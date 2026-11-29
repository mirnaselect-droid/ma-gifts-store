import { useState } from 'react'
import { Headphones, MessageCircle, Send, X, Sparkles } from 'lucide-react'

type ChatMessage={role:'assistant'|'user';text:string;handoff?:boolean}
export default function SupportChat({whatsapp}:{whatsapp:string}){
 const [open,setOpen]=useState(false)
 const [input,setInput]=useState('')
 const [busy,setBusy]=useState(false)
 const [messages,setMessages]=useState<ChatMessage[]>([{role:'assistant',text:'أهلًا بيك في M&A Gifts 🎀 اسألني عن الهدايا أو طرق الدفع أو الشحن، ولو محتاج مساعدة من فريقنا هحوّلك لخدمة العملاء.'}])
 const phone=String(whatsapp||'01288089942').replace(/\D/g,'').replace(/^0/,'20')
 const transcript=messages.map(m=>(m.role==='user'?'العميل: ':'المساعد: ')+m.text).join('\n')
 const handoffUrl='https://wa.me/'+phone+'?text='+encodeURIComponent('مرحبًا M&A Gifts، محتاج مساعدة من خدمة العملاء بخصوص الاستفسار التالي:\n'+transcript)
 const send=async()=>{
  const question=input.trim()
  if(!question||busy)return
  setMessages(v=>[...v,{role:'user',text:question}]);setInput('');setBusy(true)
  try{
   const response=await fetch('/api/support',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:question})})
   const data=await response.json()
   if(!response.ok)throw new Error(data.error||'خدمة الرد الذكي غير متاحة حاليًا.')
   setMessages(v=>[...v,{role:'assistant',text:data.answer||'خليني أحوّل سؤالك لخدمة العملاء.',handoff:!!data.handoff}])
  }catch(error){
   setMessages(v=>[...v,{role:'assistant',text:error instanceof Error?error.message:'حصلت مشكلة مؤقتة. تقدري تكلمي خدمة العملاء مباشرة.',handoff:true}])
  }finally{setBusy(false)}
 }
 return <div className="ma-support-widget">
  {open&&<section className="ma-support-panel" dir="rtl" aria-label="محادثة خدمة العملاء">
   <header><span><Sparkles size={17}/> مساعد M&A Gifts</span><button onClick={()=>setOpen(false)} aria-label="إغلاق"><X size={18}/></button></header>
   <div className="ma-support-messages">{messages.map((m,i)=><div key={i} className={'ma-support-message '+m.role}>{m.text}{m.handoff&&<a href={handoffUrl} target="_blank" rel="noreferrer"><MessageCircle size={15}/> تحويل لخدمة العملاء على واتساب</a>}</div>)}{busy&&<div className="ma-support-message assistant">بجهّز لك الرد…</div>}</div>
   <form onSubmit={e=>{e.preventDefault();send()}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="اكتب سؤالك هنا..." maxLength={1200}/><button disabled={busy||!input.trim()} aria-label="إرسال"><Send size={17}/></button></form>
   <a className="ma-support-whatsapp" href={handoffUrl} target="_blank" rel="noreferrer"><MessageCircle size={15}/> التواصل المباشر عبر واتساب</a>
  </section>}
  <button className="support-float" onClick={()=>setOpen(v=>!v)} aria-label="خدمة العملاء">{open?<X/>:<Headphones/>}</button>
 </div>
}
