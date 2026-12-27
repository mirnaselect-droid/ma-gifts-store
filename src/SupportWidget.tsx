// Independent storefront support chat with a draggable 3D M&A mascot.
import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { X, Send, Sparkles, ExternalLink, LoaderCircle } from 'lucide-react'
import { supabase } from './lib/supabase'
import { ui } from './locale'
import './ma-ai-mascot.css'

type ChatMessage={id:string;sender_role:'customer'|'admin'|'ai';body:string;created_at:string}
type Props={user:any;isArabic:boolean;locale:string;onSignIn:()=>void;whatsapp?:string}
const AI_URL='https://ma-gifts-ai-support.mirna-select.workers.dev'

export default function SupportWidget({user,isArabic,locale,onSignIn,whatsapp}:Props){
 const [open,setOpen]=useState(false),[conversationId,setConversationId]=useState<string|null>(null),[messages,setMessages]=useState<ChatMessage[]>([])
 const [draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState('')
 const [greetingVisible,setGreetingVisible]=useState(false)
 const [position,setPosition]=useState<{left:number;top:number}|null>(null)
 const dragRef=useRef<{pointerId:number;startX:number;startY:number;originX:number;originY:number;moved:boolean}|null>(null)
 const suppressClickRef=useRef(false)
 const endRef=useRef<HTMLDivElement>(null)
 const t=(ar:string,en:string)=>ui(locale,ar,en)
 const direction=locale.startsWith('ar')?'rtl':'ltr'

 useEffect(()=>{
  const key='ma-gifts-mascot-greeting-seen'
  if(window.sessionStorage.getItem(key))return
  window.sessionStorage.setItem(key,'1')
  const show=window.setTimeout(()=>setGreetingVisible(true),900)
  const hide=window.setTimeout(()=>setGreetingVisible(false),8500)
  return()=>{window.clearTimeout(show);window.clearTimeout(hide)}
 },[])

 useEffect(()=>{
  if(!open||!user||!supabase)return
  let alive=true
  setLoading(true)
  supabase.from('support_conversations').select('id,status').eq('user_id',user.id).eq('status','open').order('updated_at',{ascending:false}).limit(1).maybeSingle().then(async({data,error})=>{
   if(!alive)return
   if(error){setError(t('تعذر تحميل المحادثة. حاولوا مرة تانية.','Could not load your conversation. Please try again.'));setLoading(false);return}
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

 const startDrag=(e:ReactPointerEvent<HTMLButtonElement>)=>{
  if(e.pointerType==='mouse'&&e.button!==0)return
  const rect=e.currentTarget.getBoundingClientRect()
  dragRef.current={pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,originX:rect.left,originY:rect.top,moved:false}
  e.currentTarget.setPointerCapture(e.pointerId)
 }
 const moveDrag=(e:ReactPointerEvent<HTMLButtonElement>)=>{
  const drag=dragRef.current
  if(!drag||drag.pointerId!==e.pointerId)return
  const dx=e.clientX-drag.startX,dy=e.clientY-drag.startY
  if(!drag.moved&&Math.hypot(dx,dy)<5)return
  drag.moved=true
  suppressClickRef.current=true
  const width=e.currentTarget.offsetWidth,height=e.currentTarget.offsetHeight
  setPosition({left:Math.max(6,Math.min(window.innerWidth-width-6,drag.originX+dx)),top:Math.max(6,Math.min(window.innerHeight-height-6,drag.originY+dy))})
 }
 const endDrag=(e:ReactPointerEvent<HTMLButtonElement>)=>{
  if(dragRef.current?.pointerId===e.pointerId)dragRef.current=null
 }
 const handleMascotClick=()=>{
  if(suppressClickRef.current){suppressClickRef.current=false;return}
  setGreetingVisible(false)
  setOpen(v=>!v)
 }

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
   }else{
    const guestMessage:ChatMessage={id:'guest-'+Date.now(),sender_role:'customer',body,created_at:new Date().toISOString()}
    next=[...messages,guestMessage]
   }
   setMessages(next)
   try{
    const languageInstruction=locale.startsWith('ar-EG')?'Reply in natural Egyptian Arabic.':locale.startsWith('ar-SA')?'Reply in natural Saudi Arabic.':locale.startsWith('ar-AE')?'Reply in natural UAE Arabic.':locale.startsWith('ar-KW')?'Reply in natural Kuwaiti Arabic.':locale.startsWith('ar-LY')?'Reply in natural Libyan Arabic.':`Reply only in the language selected by the customer (locale: ${locale}).`;const requestBody=JSON.stringify({messages:[{role:'system',content:`You are Maiosha, the M&A Gifts store assistant. ${languageInstruction} Keep the reply clear, helpful, and consistent with the selected language.`},...next.slice(-8).map(x=>({role:x.sender_role==='customer'?'user':'assistant',content:x.body}))]})
    let payload:any=null,lastError:any=null
    for(let attempt=0;attempt<2;attempt++){
     try{
      const response=await fetch(AI_URL,{method:'POST',headers:{'Content-Type':'application/json'},body:requestBody})
      const data=await response.json()
      if(!response.ok||!data.answer)throw new Error(data.detail||data.error||'AI unavailable')
      payload=data;break
     }catch(err){lastError=err;if(attempt===0)await new Promise(resolve=>window.setTimeout(resolve,700))}
    }
    if(!payload?.answer)throw lastError||new Error('AI unavailable')
    setMessages(old=>[...old,{id:'ai-'+Date.now(),sender_role:'ai',body:payload.answer,created_at:new Date().toISOString()}])
   }catch{
    setMessages(old=>[...old,{id:'ai-'+Date.now(),sender_role:'ai',body:t('معلش، حصل تأخير بسيط في تجهيز الرد. رسالتك وصلت، وفريق M&A Gifts يقدر يساعدك من خلال زر واتساب الموجود تحت المحادثة. ❤️','Sorry, the reply is taking longer than expected. Your message is here, and the M&A Gifts team can help through the WhatsApp link below.'),created_at:new Date().toISOString()}])
   }
  }catch(err:any){setDraft(body);setError(err?.message||t('حصل خطأ أثناء إرسال الرسالة.','Message could not be sent.'))}
  finally{setBusy(false)}
 }
 return <div className={'ma-support-widget ma-mascot-widget'+(position?' is-dragged':'')} dir={direction} style={position?{left:position.left,top:position.top,right:'auto',bottom:'auto'}:undefined}>
  {open&&<section className="ma-support-panel" aria-label={t('محادثة الدعم','Support chat')}>
   <header className="ma-support-head"><div className="ma-support-avatar"><img src="/ma-ai-mascot.webp" alt="Maiosha" /></div><div><b>{t('Maiosha المساعد الذكي','Maiosha AI Assistant')}</b><small>{t('مساعدة ذكية · دعم المتجر','AI assistant · Store support')}</small></div><button type="button" onClick={()=>setOpen(false)} aria-label={t('إغلاق','Close')}><X/></button></header>
   <div className="ma-support-messages">
    <div className="ma-support-welcome"><Sparkles size={16}/><span>{t('أهلاً بيكم! أنا هنا علشان أساعدكم في اختيار الهدايا، ومعلومات الطلبات والدفع والشحن.','Welcome! I’m here to help you choose gifts and answer questions about orders, payment, and delivery.')}</span></div>
    {loading&&<div className="ma-support-loading"><LoaderCircle size={16}/> {t('جاري تحميل المحادثة...','Loading conversation...')}</div>}
    {messages.map(m=><div className={'ma-support-message '+(m.sender_role==='customer'?'mine':m.sender_role==='ai'?'ai':'team')} key={m.id}><small>{m.sender_role==='customer'?t('أنت','You'):m.sender_role==='ai'?t('Maiosha المساعد الذكي','Maiosha AI assistant'):t('فريق الدعم','Support team')}</small><p>{m.body}</p></div>)}
    {busy&&<div className="ma-support-thinking"><span/><span/><span/>{t('المساعدة بتجهّز الرد...','Preparing a reply...')}</div>}
    <div ref={endRef}/>
   </div>
   {error&&<div className="ma-support-error">{error}</div>}
   <form className="ma-support-compose" onSubmit={send}><textarea rows={1} value={draft} onChange={e=>setDraft(e.target.value)} placeholder={t('اكتب سؤالك هنا...','Type your message...')} maxLength={1800}/><button type="submit" disabled={busy||!draft.trim()} aria-label={t('إرسال','Send')}>{busy?<LoaderCircle size={18}/>:<Send size={18}/>}</button></form>
   <div className="ma-support-foot">{user?t('محادثتك محفوظة ويمكن لفريقنا الرد هنا.','Your chat is saved; our team can reply here.'):t('تقدروا تتواصلوا مع المساعدة من غير تسجيل. سجّلوا الدخول لحفظ المحادثة ومتابعتها مع فريقنا.','You can chat without signing in. Sign in to save the conversation and follow up with our team.')}{!user&&<button type="button" onClick={onSignIn}>{t('تسجيل الدخول','Sign in')}</button>}{whatsapp&&<a href={'https://wa.me/'+whatsapp.replace(/\D/g,'')} target="_blank" rel="noreferrer"><ExternalLink size={12}/> WhatsApp</a>}</div>
  </section>}
  {greetingVisible&&!open&&<div className="ma-mascot-greeting"><span>{t('أهلاً بيكم في M&A Gifts Store ❤️ نورتونا! وجودكم يسعدنا، وإحنا هنا علشان نساعدكم تختاروا الهدية اللي تليق بكل مناسبة. 🎁','Welcome to M&A Gifts Store ❤️ We’re so happy you’re here. Let us help you find a gift for every special moment. 🎁')}</span><button type="button" onClick={()=>setGreetingVisible(false)} aria-label={t('إغلاق الترحيب','Dismiss welcome')}><X size={13}/></button></div>}
  <button className="ma-mascot-trigger" type="button" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag} onPointerCancel={endDrag} onClick={handleMascotClick} aria-label={t('افتح Maiosha المساعد الذكي','Open Maiosha AI Assistant')} title={t('مساعدة M&A Gifts','M&A Gifts Assistant')}>
   <img src="/ma-ai-mascot.webp" alt={t('Maiosha المساعد الذكي لمتجر M&A Gifts','Maiosha, the M&A Gifts AI assistant')} draggable={false}/>
  </button>
 </div>
}
