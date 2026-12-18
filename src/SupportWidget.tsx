// Store-facing AI assistant launcher. Owner-only assistant controls remain in the private owner app.
import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { X, Send, Sparkles, ExternalLink, LoaderCircle } from 'lucide-react'
import { supabase } from './lib/supabase'

type ChatMessage={id:string;sender_role:'customer'|'admin'|'ai';body:string;created_at:string}
type Props={user:any;isArabic:boolean;onSignIn:()=>void;whatsapp?:string}
const AI_URL='https://ma-gifts-ai-support.mirna-select.workers.dev'

export default function SupportWidget({user,isArabic,onSignIn,whatsapp}:Props){
 const [open,setOpen]=useState(false),[conversationId,setConversationId]=useState<string|null>(null),[messages,setMessages]=useState<ChatMessage[]>([])
 const [draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState('')
 const [position,setPosition]=useState({right:14,bottom:14})
 const drag=useRef<{x:number;y:number;right:number;bottom:number;active:boolean;moved:boolean}|null>(null)
 const endRef=useRef<HTMLDivElement>(null)
 const t=(ar:string,en:string)=>isArabic?ar:en
 useEffect(()=>{
  if(!open||!user||!supabase)return
  let alive=true
  setLoading(true)
  supabase.from('support_conversations').select('id,status').eq('user_id',user.id).eq('status','open').order('updated_at',{ascending:false}).limit(1).maybeSingle().then(async({data,error})=>{
   if(!alive)return
   if(error){setError(t('تعذر تحميل المحادثة. حاولي مرة تانية.','Could not load your conversation. Please try again.'));setLoading(false);return}
   if(data){setConversationId(data.id);const r=await supabase!.from('support_messages').select('id,sender_role,body,created_at').eq('conversation_id',data.id).order('created_at');if(alive){if(!r.error)setMessages(r.data as ChatMessage[]||[]);setLoading(false)}}
   else{setConversationId(null);setMessages([]);setLoading(false)}
  })
  return()=>{alive=false}
 },[open,user?.id])
 useEffect(()=>{
  if(!open||!conversationId||!supabase)return
  const timer=window.setInterval(async()=>{
   const r=await supabase!.from('support_messages').select('id,sender_role,body,created_at').eq('conversation_id',conversationId).order('created_at')
   if(!r.error)setMessages(old=>{const transient=old.filter(x=>x.sender_role==='ai');const ids=new Set((r.data||[]).map((x:any)=>x.id));return [...(r.data as ChatMessage[]||[]),...transient.filter(x=>!ids.has(x.id))].sort((a,b)=>new Date(a.created_at).getTime()-new Date(b.created_at).getTime())})
  },4500)
  return()=>window.clearInterval(timer)
 },[open,conversationId])
 useEffect(()=>{endRef.current?.scrollIntoView({behavior:'smooth'})},[messages,busy,open])
 const startDrag=(e:PointerEvent<HTMLButtonElement>)=>{
  if(open)return
  drag.current={x:e.clientX,y:e.clientY,right:position.right,bottom:position.bottom,active:true,moved:false}
  e.currentTarget.setPointerCapture(e.pointerId)
 }
 const moveDrag=(e:PointerEvent<HTMLButtonElement>)=>{
  const d=drag.current;if(!d?.active)return
  const dx=e.clientX-d.x,dy=e.clientY-d.y
  if(Math.abs(dx)+Math.abs(dy)>5)d.moved=true
  if(d.moved)setPosition({right:Math.max(4,Math.min(window.innerWidth-58,d.right-dx)),bottom:Math.max(4,Math.min(window.innerHeight-58,d.bottom-dy))})
 }
 const endDrag=()=>{if(drag.current)drag.current.active=false}
 const send=async(e:FormEvent)=>{
  e.preventDefault();const body=draft.trim()
  if(!body||busy)return
  if(!supabase){setError(t('خدمة المحادثة غير متاحة حاليًا.','Chat is currently unavailable.'));return}
  setBusy(true);setError('');setDraft('')
  try{
   let next:ChatMessage[]
   if(user){
    let id=conversationId
    if(!id){const c=await supabase.from('support_conversations').insert({user_id:user.id,subject:body.slice(0,150)}).select('id').single();if(c.error)throw c.error;id=c.data.id;setConversationId(id)}
    const saved=await supabase.from('support_messages').insert({conversation_id:id,sender_id:user.id,sender_role:'customer',body}).select('id,sender_role,body,created_at').single()
    if(saved.error)throw saved.error
    next=[...messages,saved.data as ChatMessage]
   }else{const guestMessage:ChatMessage={id:'guest-'+Date.now(),sender_role:'customer',body,created_at:new Date().toISOString()};next=[...messages,guestMessage]}
   setMessages(next)
   try{
    const response=await fetch(AI_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:next.slice(-8).map(x=>({role:x.sender_role==='customer'?'user':'assistant',content:x.body}))})})
    const payload=await response.json()
    if(!response.ok||!payload.answer)throw new Error(payload.error||'AI unavailable')
    setMessages(old=>[...old,{id:'ai-'+Date.now(),sender_role:'ai',body:payload.answer,created_at:new Date().toISOString()}])
   }catch{setMessages(old=>[...old,{id:'ai-'+Date.now(),sender_role:'ai',body:t('المساعد الذكي مش متاح للحظة دي. جربي تاني بعد شوية.','The AI assistant is temporarily unavailable. Please try again shortly.'),created_at:new Date().toISOString()}])}
  }catch(err:any){setDraft(body);setError(err?.message||t('حصل خطأ أثناء إرسال الرسالة.','Message could not be sent.'))}
  finally{setBusy(false)}
 }
 return <div className="ma-support-widget" dir={isArabic?'rtl':'ltr'}>
  {open&&<section className="ma-support-panel" aria-label={t('محادثة المساعد الذكي','AI assistant chat')}>
   <header className="ma-support-head"><div className="ma-support-avatar"><img src="/ma-ai-mascot.svg" alt="" aria-hidden="true"/></div><div><b>{t('مساعد M&A Gifts','M&A Gifts Assistant')}</b><small>{t('مساعد ذكي · الدعم داخل المتجر','AI assistant · Store support')}</small></div><button type="button" onClick={()=>setOpen(false)} aria-label={t('إغلاق','Close')}><X/></button></header>
   <div className="ma-support-messages">
    <div className="ma-support-welcome"><Sparkles size={16}/><span>{t('أهلًا بيك! أنا المساعد الذكي لـ M&A Gifts. اسأليني عن الهدايا والطلبات والدفع والشحن.','Hi! I’m the M&A Gifts AI assistant. Ask me about gifts, orders, payment, and delivery.')}</span></div>
    {loading&&<div className="ma-support-loading"><LoaderCircle size={16}/> {t('جاري تحميل المحادثة...','Loading conversation...')}</div>}
    {messages.map(m=><div className={'ma-support-message '+(m.sender_role==='customer'?'mine':m.sender_role==='ai'?'ai':'team')} key={m.id}><small>{m.sender_role==='customer'?t('أنت','You'):m.sender_role==='ai'?t('المساعد الذكي','AI assistant'):t('فريق الدعم','Support team')}</small><p>{m.body}</p></div>)}
    {busy&&<div className="ma-support-thinking"><span/><span/><span/>{t('المساعد بيفكر...','Assistant is thinking...')}</div>}<div ref={endRef}/>
   </div>
   {error&&<div className="ma-support-error">{error}</div>}
   <form className="ma-support-compose" onSubmit={send}><textarea rows={1} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={t('اكتبي سؤالك هنا...','Type your message...')} maxLength={1800}/><button type="submit" disabled={busy||!draft.trim()} aria-label={t('إرسال','Send')}>{busy?<LoaderCircle size={18}/>:<Send size={18}/>}</button></form>
   <div className="ma-support-foot">{user?t('محادثتك محفوظة ويمكن لفريقنا الرد هنا.','Your chat is saved; our team can reply here.'):t('يمكنك تجربة المساعد بدون تسجيل. سجّلي الدخول لحفظ المحادثة ومتابعتها مع فريقنا.','You can chat without signing in. Sign in to save the conversation and follow up with our team.')}{!user&&<button type="button" onClick={onSignIn}>{t('تسجيل الدخول','Sign in')}</button>}{whatsapp&&<a href={'https://wa.me/'+whatsapp.replace(/\D/g,'')} target="_blank" rel="noreferrer"><ExternalLink size={12}/> WhatsApp</a>}</div>
  </section>}
  <button className="support-float ma-ai-float" type="button" style={{right:position.right,bottom:position.bottom,touchAction:'none'}} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onClick={()=>{if(!drag.current?.moved)setOpen(v=>!v);if(drag.current)drag.current.moved=false}} aria-label={t('افتح المساعد الذكي','Open AI assistant')} title={t('اسحبني أو اضغط للتحدث','Drag or tap to chat')}>
   {open?<X size={23}/>:<img className="ma-ai-mascot" src="/ma-ai-mascot.svg" alt="" aria-hidden="true"/>}
  </button>
 </div>
}
