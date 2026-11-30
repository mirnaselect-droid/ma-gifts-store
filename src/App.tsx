import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Search, ShoppingBag, UserRound, Truck, Heart, Headphones, Menu, X, ChevronDown, Instagram, Facebook, Music2, MessageCircle, Sparkles, Gift, ShieldCheck, PackageCheck, LogOut } from 'lucide-react'
import { isSupabaseConfigured, supabase, ownerSupabase } from './lib/supabase'
import AdminDashboard from './AdminDashboard'
import CustomerAccount from './CustomerAccount'
import PaymentPage from './PaymentPage'
import SupportWidget from './SupportWidget'

type Category = { id:string; slug:string; name_ar:string; name_en:string; image_url:string|null; parent_id?:string|null }
type Product = { id:string; category_id:string|null; slug:string; name_ar:string; name_en:string; description_ar:string|null; description_en:string|null; images:string[]; price:number; currency:string; is_featured:boolean; translations?:any; selected_quality?:string; display_min?:number; display_max?:number }
type StoreMenuItem={id:string;label_ar:string;label_en:string;href:string;enabled:boolean;parent_id:string|null}
const defaultStoreMenuItems:StoreMenuItem[]=[{id:'home',label_ar:'الرئيسية',label_en:'Home',href:'/',enabled:true,parent_id:null},{id:'gifts-her',label_ar:'هدايا نسائية',label_en:'Gifts for Her',href:'/category/gifts-for-her',enabled:true,parent_id:null},{id:'gifts-him',label_ar:'هدايا رجالية',label_en:'Gifts for Him',href:'/category/gifts-for-him',enabled:true,parent_id:null},{id:'design-gift',label_ar:'صممي هديتك',label_en:'Design Your Own Gift',href:'/custom-gift',enabled:true,parent_id:null},{id:'original',label_ar:'Original',label_en:'Original',href:'/category/original-products',enabled:true,parent_id:'design-gift'},{id:'mirror',label_ar:'Mirror',label_en:'Mirror',href:'/category/mirror-products',enabled:true,parent_id:'design-gift'},{id:'high-copy',label_ar:'High Copy',label_en:'High Copy',href:'/category/high-copy-products',enabled:true,parent_id:'design-gift'},{id:'copy',label_ar:'Copy',label_en:'Copy',href:'/category/copy-products',enabled:true,parent_id:'design-gift'},{id:'local-brands',label_ar:'Local Brands',label_en:'Local Brands',href:'/category/local-brands',enabled:true,parent_id:'design-gift'},{id:'accessories',label_ar:'الإكسسوارات',label_en:'Accessories',href:'/category/accessories',enabled:true,parent_id:'design-gift'},{id:'stainless',label_ar:'إكسسوارات ستانلس ستيل',label_en:'Stainless Steel Accessories',href:'/category/stainless-steel-accessories',enabled:true,parent_id:'design-gift'},{id:'fashion',label_ar:'الأزياء والملابس',label_en:'Fashion & Clothing',href:'/category/fashion-clothing',enabled:true,parent_id:'design-gift'},{id:'original-brands',label_ar:'براندات أصلية',label_en:'Original Brands',href:'/category/original-brands',enabled:true,parent_id:'design-gift'},{id:'fashion-mirror',label_ar:'ملابس Mirror',label_en:'Mirror Clothing',href:'/category/fashion-mirror',enabled:true,parent_id:'design-gift'},{id:'fashion-high-copy',label_ar:'ملابس High Copy',label_en:'High Copy Clothing',href:'/category/fashion-high-copy',enabled:true,parent_id:'design-gift'},{id:'fashion-copy',label_ar:'ملابس Copy',label_en:'Copy Clothing',href:'/category/fashion-copy',enabled:true,parent_id:'design-gift'},{id:'fashion-local',label_ar:'ملابس Local Brands',label_en:'Local Brands Clothing',href:'/category/fashion-local-brands',enabled:true,parent_id:'design-gift'},{id:'shop',label_ar:'كل المنتجات',label_en:'Shop All',href:'/shop',enabled:true,parent_id:null},{id:'occasions',label_ar:'المناسبات',label_en:'Occasions',href:'/occasions',enabled:true,parent_id:null},{id:'about',label_ar:'من نحن',label_en:'Our Story',href:'/about',enabled:true,parent_id:null},{id:'contact',label_ar:'تواصل معنا',label_en:'Contact',href:'/contact',enabled:true,parent_id:null},{id:'track',label_ar:'تتبع طلبك',label_en:'Track order',href:'/track',enabled:true,parent_id:null},{id:'wallets',label_ar:'طرق الدفع والتحويل',label_en:'Payment & transfers',href:'/wallets',enabled:true,parent_id:null}]
const fallbackCategories:Category[] = [
 {id:'2',slug:'gifts-for-her',name_ar:'هدايا نسائية',name_en:'Gifts for Her',image_url:null},
 {id:'3',slug:'gifts-for-him',name_ar:'هدايا رجالية',name_en:'Gifts for Him',image_url:null},
 {id:'5',slug:'create-your-gift',name_ar:'اختاري هديتك بذوقك',name_en:'Create Your Gift',image_url:null},
 {id:'6',slug:'original-products',name_ar:'منتجات Original',name_en:'Original Products',image_url:null,parent_id:'5'},
 {id:'7',slug:'mirror-products',name_ar:'منتجات Mirror',name_en:'Mirror Products',image_url:null,parent_id:'5'},
 {id:'8',slug:'high-copy-products',name_ar:'منتجات High Copy',name_en:'High-Copy Products',image_url:null,parent_id:'5'},
 {id:'9',slug:'copy-products',name_ar:'منتجات Copy',name_en:'Copy Products',image_url:null,parent_id:'5'},
 {id:'10',slug:'local-brands',name_ar:'منتجات Local Brands',name_en:'Local Brands',image_url:null,parent_id:'5'},
 {id:'11',slug:'accessories',name_ar:'الإكسسوارات',name_en:'Accessories',image_url:null,parent_id:'5'},
 {id:'12',slug:'stainless-steel-accessories',name_ar:'إكسسوارات ستانلس ستيل',name_en:'Stainless Steel Accessories',image_url:null,parent_id:'5'},
 {id:'13',slug:'fashion-clothing',name_ar:'الأزياء والملابس',name_en:'Fashion & Clothing',image_url:null,parent_id:'5'},
 {id:'14',slug:'fashion-original-brands',name_ar:'براندات أصلية',name_en:'Original Brands',image_url:null,parent_id:'13'},
 {id:'15',slug:'fashion-mirror',name_ar:'Mirror',name_en:'Mirror',image_url:null,parent_id:'13'},
 {id:'16',slug:'fashion-high-copy',name_ar:'High Copy',name_en:'High Copy',image_url:null,parent_id:'13'},
 {id:'17',slug:'fashion-copy',name_ar:'Copy',name_en:'Copy',image_url:null,parent_id:'13'},
 {id:'18',slug:'fashion-local-brands',name_ar:'Local Brands',name_en:'Local Brands',image_url:null,parent_id:'13'},
]
const localeNames:[string,string][]=[['ar-EG','العربية'],['en','English'],['ar-SA','السعودية'],['ar-AE','الإمارات'],['ar-KW','الكويت'],['ar-LY','ليبيا'],['tr','Türkçe'],['zh-CN','中文'],['ko','한국어'],['fr','Français'],['de','Deutsch'],['es','Español']]
const copy = {
'ar-EG':{home:'الرئيسية',products:'المنتجات',occasions:'المناسبات',about:'من نحن',contact:'تواصل معنا',login:'تسجيل الدخول',track:'تتبع طلبك',search:'ابحث عن الهدية المناسبة...',hero:'كل هدية… حكاية حب',sub:'هدايا مختارة بعناية، وتفاصيل تصنع لحظات لا تُنسى.',shop:'تسوّق الآن',categories:'تصفّح حسب الفئة',latest:'هدايا مميزة للجميع',empty:'قريبًا هنعرض أجمل الهدايا هنا',emptySub:'بنجهّز تشكيلتنا بعناية علشان كل هدية تبقى حكاية.',benefit1:'تغليف فاخر',benefit2:'دفع آمن وموثوق',benefit3:'توصيل حسب منطقتك',benefit4:'دعم ومساعدة',custom:'هدية بتصميمك الخاص',customSub:'نسّق المنتجات والألوان والتفاصيل المناسبة لتصميم هدية تناسب ذوقك ومناسبتك.',start:'ابدأ تصميم هديتك',footer:'صُنعت بحب، خصيصًا لك',all:'كل الهدايا'},
'en':{home:'Home',products:'Shop',occasions:'Occasions',about:'Our Story',contact:'Contact',login:'Sign in',track:'Track order',search:'Find your perfect gift...',hero:'Every gift tells a story of love',sub:'Thoughtfully chosen gifts, made personal just for them.',shop:'Shop now',categories:'Shop by category',latest:'Gifts for every style',empty:'Beautiful gifts are coming soon',emptySub:'We are carefully preparing our first collection.',benefit1:'Premium wrapping',benefit2:'Secure checkout',benefit3:'Regional delivery',benefit4:'Friendly support',custom:'A gift made your way',customSub:'Choose the products, colors and little details to create a gift that feels personal.',start:'Create your gift',footer:'Made with love, just for you',all:'All gifts'},
'ar-SA':{home:'الرئيسية',products:'المنتجات',occasions:'المناسبات',about:'قصتنا',contact:'تواصل معنا',login:'تسجيل الدخول',track:'تتبع الطلب',search:'ابحث عن هديتك...',hero:'كل هدية تحكي قصة حب',sub:'هدايا مختارة بعناية وتفاصيل تصنع لحظات مميزة.',shop:'تسوق الآن',categories:'تسوق حسب الفئة',latest:'هدايا تناسب كل الأذواق',empty:'قريبًا نعرض أجمل الهدايا',emptySub:'نجهز مجموعتنا بعناية لتكون كل هدية مميزة.',benefit1:'تغليف فاخر',benefit2:'دفع آمن',benefit3:'توصيل حسب منطقتك',benefit4:'خدمة عملاء',custom:'صمم هديتك بطريقتك',customSub:'اختر المنتجات والألوان والتفاصيل المناسبة لهديتك.',start:'ابدأ تصميم هديتك',footer:'صُنعت بحب خصيصًا لك',all:'كل الهدايا'},
'ar-AE':{home:'الرئيسية',products:'المنتجات',occasions:'المناسبات',about:'عن المتجر',contact:'تواصل معنا',login:'تسجيل الدخول',track:'تتبع طلبك',search:'دور على هديتك...',hero:'كل هدية وراها حكاية',sub:'هدايا مختارة بعناية وتفاصيل تفرّح أحبابك.',shop:'تسوق الحين',categories:'تصفح حسب الفئة',latest:'هدايا لكل الأذواق',empty:'قريبًا بنعرض أجمل الهدايا',emptySub:'نجهز تشكيلتنا بكل عناية.',benefit1:'تغليف راقٍ',benefit2:'دفع آمن',benefit3:'توصيل لمنطقتك',benefit4:'مساعدة ودعم',custom:'صمم هديتك بنفسك',customSub:'اختار المنتجات والألوان والتفاصيل اللي تناسب مناسبتك.',start:'ابدأ تصميم الهدية',footer:'صُنعت بحب، خصيصًا لك',all:'كل الهدايا'},
'ar-KW':{home:'الرئيسية',products:'المنتجات',occasions:'المناسبات',about:'من نحن',contact:'تواصل معنا',login:'تسجيل الدخول',track:'تتبع طلبك',search:'دور على الهدية المناسبة...',hero:'كل هدية لها حكاية',sub:'هدايا مختارة بعناية وتفاصيل تظل بالبال.',shop:'تسوق الحين',categories:'تصفح حسب الفئة',latest:'هدايا تناسب كل الأذواق',empty:'قريبًا نعرض لكم أجمل الهدايا',emptySub:'نجهز مجموعتنا بكل اهتمام.',benefit1:'تغليف فاخر',benefit2:'دفع آمن',benefit3:'توصيل لمنطقتك',benefit4:'خدمة ومساعدة',custom:'صمم هديتك على ذوقك',customSub:'اختار المنتجات والألوان والتفاصيل المناسبة.',start:'ابدأ تصميم هديتك',footer:'صُنعت بحب خصيصًا لك',all:'كل الهدايا'},
'ar-LY':{home:'الرئيسية',products:'المنتجات',occasions:'المناسبات',about:'من نحن',contact:'تواصل معانا',login:'تسجيل الدخول',track:'تتبع طلبك',search:'دور على الهدية المناسبة...',hero:'كل هدية وراها حكاية',sub:'هدايا مختارة بعناية وتفاصيل تفرّح اللي تحبهم.',shop:'تسوق توا',categories:'تصفح حسب الفئة',latest:'هدايا لكل الأذواق',empty:'قريبًا بنعرضوا أجمل الهدايا',emptySub:'نجهزوا تشكيلتنا بكل عناية.',benefit1:'تغليف فاخر',benefit2:'دفع آمن',benefit3:'توصيل حسب منطقتك',benefit4:'دعم ومساعدة',custom:'صمم هديتك على ذوقك',customSub:'اختار المنتجات والألوان والتفاصيل اللي تناسب مناسبتك.',start:'ابدأ تصميم هديتك',footer:'صُنعت بحب، خصيصًا لك',all:'كل الهدايا'}
} as const
function App(){
 const isOwnerRoute=window.location.pathname.replace(/\/+$/,'')==='/owner'
 const isWalletRoute=window.location.pathname.replace(/\/+$/,'')==='/wallets'
 const [locale,setLocale]=useState('ar-EG')
 const [categories,setCategories]=useState<Category[]>(fallbackCategories)
 const [products,setProducts]=useState<Product[]>([])
 const [storeConfig,setStoreConfig]=useState<any>({})
 const [menuConfig,setMenuConfig]=useState<{font_size:number;items:StoreMenuItem[]}>({font_size:14,items:defaultStoreMenuItems})
 const [shippingConfig,setShippingConfig]=useState<any>({configured:false,fees:{}})
 const [cartItems,setCartItems]=useState<{product:Product;quantity:number}[]>([])
 const [cartOpen,setCartOpen]=useState(false)
 const [checkoutOpen,setCheckoutOpen]=useState(false)
 const [paymentOrder,setPaymentOrder]=useState<any>(null)
 const [checkoutMessage,setCheckoutMessage]=useState('')
 const [checkoutBusy,setCheckoutBusy]=useState(false)
 const [trackNumber,setTrackNumber]=useState('')
 const [trackLoading,setTrackLoading]=useState(false)
 const [trackResult,setTrackResult]=useState<any>(null)
 const [trackMessage,setTrackMessage]=useState('')
 const [shipping,setShipping]=useState({name:'',phone:'',whatsapp:'',country:'EG',governorate:'',city:'',address:'',notes:'',payment:'instapay'})
 const [menuOpen,setMenuOpen]=useState(false)
 const [search,setSearch]=useState('')
 const [selectedCategoryId,setSelectedCategoryId]=useState<string|null>(null)
 const [luxuryCount,setLuxuryCount]=useState('full')
 const [luxuryQuality,setLuxuryQuality]=useState('Original')
 const [currentPath,setCurrentPath]=useState(window.location.pathname)
 const [showSearch,setShowSearch]=useState(false)
 const [dbStatus,setDbStatus]=useState<'loading'|'connected'|'offline'>('loading')
 const [session,setSession]=useState<any>(null)
 const [sessionReady,setSessionReady]=useState(false)
 const [isAdmin,setIsAdmin]=useState(false)
 const [adminCheckDone,setAdminCheckDone]=useState(false)
 const [ownerAccessMessage,setOwnerAccessMessage]=useState('')
 const [ownerSession,setOwnerSession]=useState<any>(null)
 const [ownerAuthorized,setOwnerAuthorized]=useState(false)
 const [ownerEmail,setOwnerEmail]=useState('')
 const [ownerPassword,setOwnerPassword]=useState('')
 const [ownerLoginMessage,setOwnerLoginMessage]=useState('')
 const [ownerLoginBusy,setOwnerLoginBusy]=useState(false)
 const [adminOpen,setAdminOpen]=useState(false)
 const [accountOpen,setAccountOpen]=useState(false)
 const [authOpen,setAuthOpen]=useState(false)
 const [authMode,setAuthMode]=useState<'signin'|'signup'>('signin')
 const [authName,setAuthName]=useState('')
 const [authEmail,setAuthEmail]=useState('')
 const [authPassword,setAuthPassword]=useState('')
 const [authMessage,setAuthMessage]=useState('')
 const [authBusy,setAuthBusy]=useState(false)
 const isArabic=locale.startsWith('ar')
 const t=copy[locale as keyof typeof copy] ?? (isArabic?copy['ar-EG']:copy.en)
 const currency = locale==='ar-EG'?'EGP':locale==='ar-SA'?'SAR':locale==='ar-AE'?'AED':locale==='ar-KW'?'KWD':locale==='ar-LY'?'LYD':'EGP'
 useEffect(()=>{document.documentElement.lang=isArabic?'ar':locale;document.documentElement.dir=isArabic?'rtl':'ltr'},[locale,isArabic])
 useEffect(()=>{try{const saved=localStorage.getItem('ma-gifts-cart');if(saved){const parsed=JSON.parse(saved);if(Array.isArray(parsed))setCartItems(parsed)}}catch{}},[])
 useEffect(()=>{try{localStorage.setItem('ma-gifts-cart',JSON.stringify(cartItems))}catch{}},[cartItems])

 useEffect(()=>{
  if(!supabase){setSessionReady(true);return}
  let alive=true
  supabase.auth.getSession().then(({data})=>{if(alive){setSession(data.session);setSessionReady(true)}})
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{if(alive){setSession(next);setSessionReady(true)}})
  return()=>{alive=false;subscription.unsubscribe()}
 },[])
 useEffect(()=>{
  let alive=true
  if(!supabase||!session?.user){setIsAdmin(false);setAdminCheckDone(true);return}
  setAdminCheckDone(false)
  supabase.from('store_admins').select('user_id').eq('user_id',session.user.id).maybeSingle()
   .then(({data,error})=>{if(alive){setIsAdmin(!error&&!!data);setAdminCheckDone(true)}})
  return()=>{alive=false}
 },[session])
 useEffect(()=>{
  if(!ownerSupabase)return
  let alive=true
  ownerSupabase.auth.getSession().then(({data})=>{if(alive)setOwnerSession(data.session)})
  const {data:{subscription}}=ownerSupabase.auth.onAuthStateChange((_event,next)=>{if(alive)setOwnerSession(next)})
  return()=>{alive=false;subscription.unsubscribe()}
 },[])
 useEffect(()=>{
  if(!isOwnerRoute||!ownerSession?.user||!ownerSupabase){setOwnerAuthorized(false);return}
  let alive=true
  ownerSupabase.from('store_admins').select('user_id').eq('user_id',ownerSession.user.id).maybeSingle().then(({data,error})=>{
   if(!alive)return
   setOwnerAuthorized(!error&&!!data)
   setOwnerAccessMessage(error||!data?'الحساب ده مش مصرح له بإدارة المتجر.':'')
  })
  return()=>{alive=false}
 },[isOwnerRoute,ownerSession])
 const submitOwnerLogin=async(e:FormEvent)=>{
  e.preventDefault();if(!ownerSupabase)return
  setOwnerLoginBusy(true);setOwnerLoginMessage('')
  try{
   const {data,error}=await ownerSupabase.auth.signInWithPassword({email:ownerEmail.trim(),password:ownerPassword})
   if(error)throw error
   const {data:allowed,error:checkError}=await ownerSupabase.from('store_admins').select('user_id').eq('user_id',data.user.id).maybeSingle()
   if(checkError||!allowed){await ownerSupabase.auth.signOut();throw new Error('هذا الحساب غير مصرح له بالدخول إلى لوحة الإدارة.')}
   setOwnerPassword('');setOwnerSession(data.session);setOwnerAuthorized(true)
  }catch(err){setOwnerLoginMessage(err instanceof Error?err.message:'تعذر تسجيل الدخول. راجعي البيانات وحاولي مرة أخرى.')}
  finally{setOwnerLoginBusy(false)}
 }
 const closeOwnerDashboard=async()=>{
  if(ownerSupabase)await ownerSupabase.auth.signOut()
  setOwnerSession(null);setOwnerAuthorized(false);setOwnerPassword('')
  window.location.href='/'
 }
 useEffect(()=>{let alive=true;(async()=>{if(!supabase){setDbStatus('offline');return}const [c,p]=await Promise.all([supabase.from('categories').select('id,slug,name_ar,name_en,image_url,parent_id').eq('is_active',true).order('sort_order'),supabase.from('products').select('id,category_id,slug,name_ar,name_en,description_ar,description_en,images,price,currency,is_featured,translations').eq('is_active',true).order('sort_order')]);if(!alive)return;if(!c.error&&c.data?.length)setCategories(c.data);if(!p.error)setProducts(p.data??[]);setDbStatus(c.error||p.error?'offline':'connected')})();return()=>{alive=false}},[])
 useEffect(()=>{if(!supabase)return;let alive=true;Promise.all([supabase.from('store_settings').select('value').eq('key','storefront').maybeSingle(),supabase.from('store_settings').select('value').eq('key','shipping').maybeSingle(),supabase.from('store_settings').select('value').eq('key','storefront_navigation').maybeSingle()]).then(([store,delivery,navigation])=>{if(!alive)return;if(store.data?.value)setStoreConfig(store.data.value);if(delivery.data?.value)setShippingConfig(delivery.data.value);if(navigation.data?.value&&Array.isArray(navigation.data.value.items))setMenuConfig({font_size:Number(navigation.data.value.font_size)||14,items:navigation.data.value.items})});return()=>{alive=false}},[])
 useEffect(()=>{
  if(currentPath.replace(/\/+$/,'')!=='/payment'||!session?.user||paymentOrder||!supabase)return
  const savedId=localStorage.getItem('ma-current-payment-order')
  if(!savedId)return
  let alive=true
  supabase.from('orders').select('id,order_number,total,currency,payment_status,status').eq('id',savedId).eq('user_id',session.user.id).maybeSingle().then(({data})=>{if(alive&&data)setPaymentOrder(data)})
  return()=>{alive=false}
 },[currentPath,session?.user?.id,paymentOrder])
 const displayProducts=products
 const filtered=useMemo(()=>(currentPath==='/'||currentPath==='/index.html'?displayProducts.filter(p=>p.translations?.show_on_home!==false && (p.slug!=='luxury-pink-self-care-box' || p.translations?.show_on_home===true)):displayProducts).filter(p=>(!selectedCategoryId||p.category_id===selectedCategoryId)&&(p.name_ar+' '+p.name_en).toLowerCase().includes(search.toLowerCase())),[displayProducts,search,selectedCategoryId,currentPath])
 const navigate=(path:string)=>{if(path!==window.location.pathname){window.history.pushState({},'',path);setCurrentPath(path)}setMenuOpen(false);window.scrollTo({top:0,behavior:'smooth'})}
 useEffect(()=>{const onPop=()=>setCurrentPath(window.location.pathname);window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[])
 const routeSlug=decodeURIComponent(currentPath.split('/').filter(Boolean).pop()||'')
 const routeCategory=categories.find(c=>c.slug===routeSlug && currentPath.startsWith('/category/'))||null
 const routeProduct=displayProducts.find(p=>p.slug===routeSlug && currentPath.startsWith('/product/'))||null
 const routeCategoryIds=routeCategory?[routeCategory.id,...categories.filter(c=>c.parent_id===routeCategory.id).map(c=>c.id),...categories.filter(c=>categories.some(p=>p.parent_id===routeCategory.id&&p.id===c.parent_id)).map(c=>c.id)]:[]
 const routeProducts=routeCategory?displayProducts.filter(p=>routeCategoryIds.includes(p.category_id||'')):displayProducts
 const isPaymentRoute=currentPath.replace(/\/+$/,'')==='/payment'
 const isHomeRoute=currentPath==='/'||currentPath==='/index.html'
 const isShopRoute=currentPath==='/shop'||currentPath==='/occasions'
 const routePageTitle=currentPath==='/about'?(isArabic?'من نحن':'Our Story'):currentPath==='/contact'?(isArabic?'تواصلي معنا':'Contact Us'):currentPath==='/track'?(isArabic?'تتبّع طلبك':'Track Your Order'):currentPath==='/policies'?(isArabic?'السياسات والأسئلة الشائعة':'Policies & FAQs'):currentPath==='/custom-gift'?(isArabic?'صممي هديتك':'Create Your Gift'):(isArabic?'المنتجات':'Shop')
 const categoryLabel=(name:string)=>name.replace(/بوكسات|بوكس/gi,'هدايا').replace(/Gift Boxes|Gift Box/gi,'Gifts').replace(/Boxes|Box/gi,'Gifts')
 const productLabel=(name:string)=>name.replace(/بوكسات|بوكس/gi,'هدية').replace(/Gift Boxes|Gift Box/gi,'Gift').replace(/Boxes|Box/gi,'Gift')
 const money=(n:number,c:string)=>new Intl.NumberFormat(locale,{style:'currency',currency:c||currency,maximumFractionDigits:0}).format(n)
 const currentStoreCurrency=String(shippingConfig.countries?.[shipping.country]?.areas?.[shipping.governorate]?.currency||shippingConfig.countries?.[shipping.country]?.currency||'EGP').toUpperCase()
 const getPriceRange=(product:Product,quality:string|null=null,targetCurrency=currentStoreCurrency):{min:number;max:number}|null=>{
  const options=product.translations?.quality_options||{}
  const selected=quality?options[quality]:null
  if(selected?.enabled){
   const foreign=selected.currency_prices?.[targetCurrency]
   if(foreign&&Number(foreign.min)>0&&Number(foreign.max)>=Number(foreign.min))return {min:Number(foreign.min),max:Number(foreign.max)}
   if(String(product.currency||'EGP').toUpperCase()===targetCurrency&&Number(selected.min)>0&&Number(selected.max)>=Number(selected.min))return {min:Number(selected.min),max:Number(selected.max)}
   return null
  }
  const base=product.translations?.currency_prices?.[targetCurrency]
  if(base&&Number(base.min)>0&&Number(base.max)>=Number(base.min))return {min:Number(base.min),max:Number(base.max)}
  const firstOption=Object.values(options).find((v:any)=>v?.enabled) as any
  const firstForeign=firstOption?.currency_prices?.[targetCurrency]
  if(firstForeign&&Number(firstForeign.min)>0&&Number(firstForeign.max)>=Number(firstForeign.min))return {min:Number(firstForeign.min),max:Number(firstForeign.max)}
  if(String(product.currency||'EGP').toUpperCase()===targetCurrency&&Number(product.price)>0)return {min:Number(product.price),max:Number(product.price)}
  return null
 }
 const getProductPrice=(product:Product,quality:string|null=null)=>getPriceRange(product,quality)?.min??0
 const cartSubtotal=cartItems.reduce((sum,item)=>sum+getProductPrice(item.product,item.product.selected_quality)*item.quantity,0)
 const isOriginalMirrorOrder=cartItems.length>0&&cartItems.every(item=>['original','mirror'].includes(String(item.product.selected_quality||'').trim().toLowerCase()))
 const isThresholdFreeShipping=currentStoreCurrency==='EGP'&&cartSubtotal>=5500
 const isFreeShippingOrder=isOriginalMirrorOrder||isThresholdFreeShipping
 const selectedCountryConfig=shippingConfig.countries?.[shipping.country]||null
 const selectedAreaConfig=selectedCountryConfig?.areas?.[shipping.governorate]||null
 // Shipping fees and delivery windows are loaded from owner-managed Supabase settings; country currency must match every cart item before checkout.
 // Preview branch mirrors main for review; production deployments remain disabled.
 const currentShippingFee=isFreeShippingOrder?0:Number(selectedAreaConfig?.fee??shippingConfig.fees?.[shipping.governorate]??0)
 const currentShippingCurrency=selectedAreaConfig?.currency||selectedCountryConfig?.currency||'EGP'
 const cartCurrencyMatchesCountry=cartItems.length>0&&cartItems.every(item=>!!getPriceRange(item.product,item.product.selected_quality,String(currentShippingCurrency).toUpperCase()))
 const supportedCountries=Object.entries(shippingConfig.countries||{}).filter(([,v]:any)=>v?.enabled!==false)
 const cartCount=cartItems.reduce((sum,item)=>sum+item.quantity,0)
 const accountName=String(session?.user?.user_metadata?.first_name||session?.user?.user_metadata?.full_name||session?.user?.email?.split('@')[0]||'').trim()
 const addToCart=(product:Product)=>setCartItems(items=>{const options=product.translations?.quality_options||{};const selected=product.selected_quality||(Object.entries(options).find(([,v]:any)=>v?.enabled)?.[0] as string|undefined)||null;const range=getPriceRange(product,selected);if(!range)return items;const priced={...product,selected_quality:selected||undefined,price:range?.min??product.price,currency:currentStoreCurrency};const key=priced.id+'::'+(priced.selected_quality||'');const found=items.find(item=>item.product.id+'::'+(item.product.selected_quality||'')===key);return found?items.map(item=>item.product.id+'::'+(item.product.selected_quality||'')===key?{...item,quantity:item.quantity+1}:item):[...items,{product:priced,quantity:1}]})
 const changeCartQuantity=(productId:string,delta:number,quality?:string)=>setCartItems(items=>items.map(item=>item.product.id===productId&&(item.product.selected_quality||'')===(quality||'')?{...item,quantity:item.quantity+delta}:item).filter(item=>item.quantity>0))

 const submitAuth=async(e:FormEvent)=>{
  e.preventDefault()
  if(!supabase){setAuthMessage(isArabic?'الاتصال بقاعدة البيانات غير جاهز.':'Store connection is not configured.');return}
  setAuthBusy(true);setAuthMessage('')
  try{
   if(authMode==='signup'){
    const {data,error}=await supabase.auth.signUp({email:authEmail.trim(),password:authPassword,options:{data:{first_name:authName.trim()}}})
    if(error)throw error
    if(data.user && data.session){
     const {error:profileError}=await supabase.from('profiles').upsert({id:data.user.id,first_name:authName.trim()},{onConflict:'id'})
     if(profileError){setAuthMessage(isArabic?'تم إنشاء الحساب، لكن تعذر حفظ بيانات الملف الشخصي. يمكنك تسجيل الدخول، وسنراجع صلاحيات الملف الشخصي.':'Your account was created, but profile details could not be saved. You can still sign in; profile permissions need review.');return}
     setAuthMessage(isArabic?'تم إنشاء الحساب بنجاح.':'Your account has been created.')
     setAuthOpen(false)
    }else setAuthMessage(isArabic?'راجعي بريدك الإلكتروني لتأكيد الحساب.':'Check your email to confirm your account.')
   }else{
    const {error}=await supabase.auth.signInWithPassword({email:authEmail.trim(),password:authPassword})
    if(error)throw error
    setAuthOpen(false);setAuthPassword('');setAuthMessage('')
   }
  }catch(err){setAuthMessage(err instanceof Error?err.message:(isArabic?'حصل خطأ، حاولي مرة تانية.':'Something went wrong. Please try again.'))}
  finally{setAuthBusy(false)}
 }
 const signOut=async()=>{if(supabase)await supabase.auth.signOut();setIsAdmin(false);setAuthOpen(false)}
 const reviewCheckout=async(e:FormEvent)=>{
  e.preventDefault();setCheckoutMessage('')
  if(!supabase||!session?.user){setCheckoutMessage(isArabic?'سجّلي الدخول أولًا لإتمام الطلب.':'Please sign in before placing an order.');return}
  if(!cartItems.length){setCheckoutMessage(isArabic?'السلة فارغة. أضيفي منتجًا أولًا.':'Your cart is empty.');return}
  const fullCity=[shipping.governorate,shipping.city].filter(Boolean).join(' - ').trim()
  if(shipping.name.trim().length<2){setCheckoutMessage(isArabic?'اكتبي الاسم بالكامل بشكل صحيح.':'Please enter your full name.');return}
  if((shipping.whatsapp||shipping.phone).trim().length<6){setCheckoutMessage(isArabic?'راجعي رقم الهاتف؛ لازم يكون 6 أرقام على الأقل.':'Please enter a valid phone number.');return}
  if(shipping.country.trim().length<2){setCheckoutMessage(isArabic?'اكتبي اسم الدولة بشكل صحيح.':'Please enter a valid country.');return}
  if(!shipping.governorate.trim()||!selectedAreaConfig||selectedAreaConfig.enabled===false||shipping.city.trim().length<2||fullCity.length>120){setCheckoutMessage(isArabic?'راجعي اختيار المحافظة واكتبي المدينة أو المركز بشكل صحيح (حرفين على الأقل).':'Please choose a governorate and enter a valid city or district.');return}
  if(!cartCurrencyMatchesCountry){setCheckoutMessage(isArabic?'أسعار المنتجات في السلة غير مضبوطة بعملة الدولة المختارة. اختاري مصر أو أضيفي أسعار المنتجات بعملة الدولة أولًا.':'Cart products are not priced in the selected country currency yet. Choose Egypt or add product prices in the destination currency first.');return}
  if(shipping.address.trim().length<5){setCheckoutMessage(isArabic?'اكتبي العنوان بالتفصيل، 5 أحرف على الأقل.':'Please enter a more detailed address.');return}
  setCheckoutBusy(true)
  try{
   const {data,error}=await supabase.functions.invoke('create-order',{body:{
    customer_name:shipping.name.trim(),customer_phone:(shipping.whatsapp||shipping.phone).trim(),
    country:shipping.country.trim(),city:[shipping.governorate,shipping.city].filter(Boolean).join(' - '),
    shipping_address:shipping.address.trim(),notes:shipping.notes.trim(),payment_method:'pending_selection',
    items:cartItems.map(item=>{const selected=item.product.selected_quality;const option=selected?item.product.translations?.quality_options?.[selected]:null;return {product_id:String(item.product.id),quantity:Number(item.quantity),quality:selected&&option?.enabled?selected:null}})
   }})
   if(error){
    let code='',detail=''
    try{
     const response=(error as any).context as Response|undefined
     if(response){
      const payload=await response.clone().json().catch(()=>null)
      code=String(payload?.error||'')
      detail=String(payload?.detail||'')
     }
    }catch{}
    if(!code&&typeof (error as any)?.message==='string')detail=String((error as any).message).slice(0,160)
    if(code==='INVALID_ORDER'){
     const messages:Record<string,string>={INVALID_CUSTOMER_NAME:'اكتبي الاسم بالكامل بشكل صحيح.',INVALID_PHONE:'راجعي رقم الهاتف؛ لازم يكون 6 أرقام على الأقل.',INVALID_COUNTRY:'اكتبي اسم الدولة بشكل صحيح.',INVALID_CITY:'اكتبي المحافظة والمدينة بشكل صحيح.',INVALID_ADDRESS:'اكتبي العنوان بالتفصيل.',INVALID_PAYMENT_METHOD:'اختاري طريقة دفع صحيحة.',INVALID_PRODUCT_QUALITY:'اختاري درجة جودة متاحة لهذا المنتج.',INVALID_SHIPPING_GOVERNORATE:'اختاري منطقة متاحة من قائمة الدولة لحساب رسوم الشحن.',COUNTRY_CURRENCY_MISMATCH:'المنتجات المختارة مسجلة بعملة مختلفة عن عملة الدولة. يلزم ضبط أسعار المنتجات بعملة هذه الدولة أولًا.',COUNTRY_UNAVAILABLE:'التوصيل لهذه الدولة متوقف حاليًا. اختاري دولة أخرى أو تواصلي مع خدمة العملاء.',SHIPPING_NOT_CONFIGURED:'رسوم الشحن غير متاحة حاليًا؛ تواصلي مع خدمة العملاء.',INVALID_CART:'السلة غير صالحة. حدّثي الصفحة وحاولي مرة أخرى.',INVALID_CART_ITEM:'فيه منتج أو كمية غير صالحة في السلة.',INVALID_QUANTITY:'راجعي كمية المنتج المطلوبة.',MIXED_CURRENCIES_NOT_SUPPORTED:'لا يمكن جمع منتجات بعملات مختلفة في طلب واحد.'}
     throw new Error(messages[detail]||'بيانات الطلب غير مكتملة أو غير صحيحة ('+detail+'). راجعي بيانات الشحن وحاولي مرة أخرى.')
    }
    if(code==='OUT_OF_STOCK')throw new Error(isArabic?'الكمية المطلوبة غير متاحة حاليًا. راجعي المخزون أو قللي الكمية.':'Requested quantity is not currently available. Please check stock or reduce the quantity.')
    if(code==='PRODUCT_UNAVAILABLE')throw new Error(isArabic?'أحد المنتجات لم يعد متاحًا. حدّثي السلة وحاولي مرة أخرى.':'A product is no longer available. Refresh your cart and try again.')
    if(code==='AUTH_REQUIRED')throw new Error(isArabic?'انتهت جلسة الدخول. سجّلي الدخول مرة أخرى.':'Your session expired. Please sign in again.')
    throw new Error(isArabic?'تعذر تسجيل الطلب حاليًا. حاولي مرة أخرى بعد قليل.':'We could not place the order right now. Please try again.')
   }
   const order=data?.order
   if(!order?.order_number)throw new Error(isArabic?'لم يصل تأكيد تسجيل الطلب. لا تعيدي المحاولة قبل مراجعة الطلبات.':'The order confirmation was not returned. Please check your orders before retrying.')
   setPaymentOrder(order);localStorage.setItem('ma-current-payment-order',order.id)
   setCartItems([]);setCheckoutOpen(false);navigate('/payment')
  }catch(err){
   setCheckoutMessage(err instanceof Error?err.message:(isArabic?'حصل خطأ أثناء إنشاء الطلب. حاولي مرة أخرى.':'An error occurred while placing the order. Please try again.'))
  }finally{setCheckoutBusy(false)}
 }
 const lookupOrder=async(e:FormEvent)=>{
  e.preventDefault();setTrackResult(null);setTrackMessage('')
  if(!session?.user){setTrackMessage(isArabic?'سجّلي الدخول بنفس الحساب المستخدم عند إنشاء الطلب لمتابعة حالته.':'Sign in with the account used to place the order to view its status.');setAuthMode('signin');setAuthOpen(true);return}
  if(!supabase){setTrackMessage(isArabic?'الاتصال بقاعدة البيانات غير متاح حاليًا.':'The store database is unavailable.');return}
  const number=trackNumber.trim()
  if(!number){setTrackMessage(isArabic?'اكتبي رقم الطلب أولًا.':'Enter your order number first.');return}
  setTrackLoading(true)
  try{
   const {data,error}=await supabase.from('orders').select('order_number,status,payment_status,total,currency,created_at,delivery_min_days,delivery_max_days,estimated_delivery_date,shipped_at,delivery_window_start,delivery_window_end,tracking_note,tracking_updated_at').eq('order_number',number).eq('user_id',session.user.id).maybeSingle()
   if(error){setTrackMessage(isArabic?'تعذر الاستعلام عن الطلب حاليًا. حاولي مرة أخرى.':'Could not retrieve this order right now. Please try again.');return}
   if(!data){setTrackMessage(isArabic?'لم يتم العثور على طلب بهذا الرقم في حسابك. تأكدي من الرقم والحساب المستخدم.':'No order with that number was found in your account. Check the number and signed-in account.');return}
   setTrackResult(data)
  }catch{
   setTrackMessage(isArabic?'حصلت مشكلة أثناء الاتصال. حاولي مرة أخرى.':'A connection problem occurred. Please try again.')
  }finally{setTrackLoading(false)}
 }


 if(isOwnerRoute){
  if(!ownerSupabase)return <div className="auth-gate" dir="rtl"><section className="auth-welcome-card"><h1>لوحة إدارة M&amp;A Gifts</h1><p>خدمة تسجيل دخول المالكة غير متاحة حاليًا.</p></section></div>
  if(ownerSession&&ownerAuthorized)return <AdminDashboard email={ownerSession.user.email} onClose={closeOwnerDashboard}/>
  return <div className="auth-gate owner-auth-gate" dir="rtl"><section className="auth-welcome-card"><div className="auth-welcome-mark">M&amp;A <span>♡</span></div><h1>دخول المالكة</h1><p>تسجيل دخول مستقل وآمن للوحة إدارة M&amp;A Gifts.</p><form onSubmit={submitOwnerLogin}><label>البريد الإلكتروني<input required type="email" value={ownerEmail} onChange={e=>setOwnerEmail(e.target.value)} autoComplete="username"/></label><label>كلمة المرور<input required type="password" value={ownerPassword} onChange={e=>setOwnerPassword(e.target.value)} autoComplete="current-password"/></label>{(ownerLoginMessage||ownerAccessMessage)&&<p className="auth-message" role="alert">{ownerLoginMessage||ownerAccessMessage}</p>}<button className="add-btn auth-submit" disabled={ownerLoginBusy}>{ownerLoginBusy?'جارٍ التحقق…':'دخول لوحة الإدارة'}</button></form><a className="auth-switch" href="/">العودة إلى المتجر</a><small className="auth-gate-note">دخول خاص بالمالكة فقط · M&amp;A Gifts</small></section></div>
 }
 if(!sessionReady)return <div className="auth-gate" dir="rtl"><div className="auth-welcome-card auth-loading"><div className="auth-welcome-mark">M&amp;A <span>♡</span></div><p>لحظات ونفتح لك عالم الهدايا...</p></div></div>
  if(!session?.user&&!isOwnerRoute)return <div className="auth-gate" dir={isArabic?'rtl':'ltr'}><section className="auth-welcome-card"><div className="auth-welcome-mark">M&amp;A <span>♡</span></div><h1>{authMode==='signin'?(isArabic?'أهلاً بيك في M&amp;A Gifts':'Welcome to M&amp;A Gifts'):(isArabic?'إنشاء حساب جديد':'Create your account')}</h1><p>{isArabic?'سجّلي الدخول أو أنشئي حسابك لمشاهدة المتجر وإتمام طلباتك.':'Sign in or create an account to enter the store and place orders.'}</p><form onSubmit={submitAuth}>{authMode==='signup'&&<label>{isArabic?'الاسم':'Name'}<input required value={authName} onChange={e=>setAuthName(e.target.value)} autoComplete="name"/></label>}<label>{isArabic?'البريد الإلكتروني':'Email'}<input required type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} autoComplete="email"/></label><label>{isArabic?'كلمة المرور':'Password'}<input required minLength={6} type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} autoComplete={authMode==='signin'?'current-password':'new-password'}/></label>{authMessage&&<p className="auth-message" role="status">{authMessage}</p>}<button className="add-btn auth-submit" disabled={authBusy}>{authBusy?(isArabic?'جاري التنفيذ…':'Please wait…'):(authMode==='signin'?(isArabic?'تسجيل الدخول':'Sign in'):(isArabic?'إنشاء الحساب':'Create account'))}</button></form><button className="auth-switch" onClick={()=>{setAuthMode(authMode==='signin'?'signup':'signin');setAuthMessage('')}}>{authMode==='signin'?(isArabic?'مفيش حساب؟ أنشئي حساب جديد':'New here? Create an account'):(isArabic?'عندك حساب؟ سجلي الدخول':'Already registered? Sign in')}</button><small className="auth-gate-note">M&amp;A Gifts · Made with Love, Just for You</small></section></div>
 if(isWalletRoute)return <div className="wallets-page" dir={isArabic?'rtl':'ltr'}><header><a href="/">M&amp;A Gifts 🎀</a><a href="/">الرئيسية</a></header><main><div className="wallets-hero"><span className="wallets-kicker">M&amp;A GIFTS · PAYMENT OPTIONS</span><div className="wallets-hero-icon">♡</div><h1>طرق الدفع والتحويل</h1><p>كل طرق الدفع المتاحة وبيانات التحويل الرسمية في مكان واحد. اختار الطريقة الأنسب لك، واحتفظ بإيصال التحويل.</p></div><div className="wallets-methods"><section className="wallet-card wallets-instapay"><div className="wallet-icon">↗</div><div className="wallet-card-copy"><small>INSTANT TRANSFER</small><h2>الدفع عبر InstaPay</h2><p>معرّف التحويل</p><strong className="wallet-account-value">{(storeConfig.payments?.instapay_handles||[storeConfig.payments?.instapay_handle||'merna.mamdouh2696@instapay']).filter(Boolean).join(' · ')}</strong><p className="wallet-detail-note">تأكد من كتابة معرّف التحويل بشكل صحيح قبل إتمام العملية.</p><a className="wallet-action" href={storeConfig.payments?.instapay_url||'https://ipn.eg/S/merna.mamdouh2696/instapay/1me6lo'} target="_blank" rel="noreferrer">فتح InstaPay <span>↗</span></a></div></section><section className="wallets-group"><div className="wallets-section-heading"><span>01</span><div><h2>المحافظ الإلكترونية</h2><p>حوّل مباشرة إلى رقم المحفظة المناسب.</p></div></div>{Object.entries({orange_cash:storeConfig.wallets?.orange_cash_numbers?.length?storeConfig.wallets.orange_cash_numbers:storeConfig.wallets?.orange_cash||'01288089942',vodafone_cash:storeConfig.wallets?.vodafone_cash_numbers?.length?storeConfig.wallets.vodafone_cash_numbers:storeConfig.wallets?.vodafone_cash,etisalat_cash:storeConfig.wallets?.etisalat_cash_numbers?.length?storeConfig.wallets.etisalat_cash_numbers:storeConfig.wallets?.etisalat_cash,we_pay:storeConfig.wallets?.we_pay_numbers?.length?storeConfig.wallets.we_pay_numbers:storeConfig.wallets?.we_pay}).filter(([,number])=>!!number).map(([key,number])=><article className="wallet-card wallet-method-card" key={key}><div className="wallet-icon">▣</div><div className="wallet-card-copy"><small>E-WALLET</small><h3>{{orange_cash:'Orange Cash',vodafone_cash:'Vodafone Cash',etisalat_cash:'Etisalat Cash',we_pay:'WE Pay'}[key]}</h3><p>رقم المحفظة الإلكترونية</p><strong className="wallet-account-value">{(Array.isArray(number)?number:[number]).filter(Boolean).map((n:any,i:number)=><span key={i} style={{display:'block'}}>{String(n)} <a href={'tel:'+String(n).replace(/\s/g,'')}>اتصال</a></span>)}</strong></div></article>)}</section>{(storeConfig.payments?.bank_account_name||storeConfig.payments?.bank_account_number)&&<section className="wallet-card wallet-bank-card"><div className="wallet-icon">▤</div><div className="wallet-card-copy"><small>BANK TRANSFER</small><h2>التحويل البنكي</h2>{storeConfig.payments?.bank_account_name&&<p>اسم صاحب الحساب</p>}{storeConfig.payments?.bank_account_name&&<strong>{storeConfig.payments.bank_account_name}</strong>}{storeConfig.payments?.bank_account_number&&<><p>رقم الحساب البنكي</p><strong className="wallet-account-value">{storeConfig.payments.bank_account_number}</strong></>}</div></section>}{storeConfig.payments?.card_payment_url&&storeConfig.payments?.bank_cards_enabled!==false&&<section className="wallet-card wallet-bank-card"><div className="wallet-icon">▣</div><div className="wallet-card-copy"><small>SECURE CHECKOUT</small><h2>البطاقات البنكية</h2><p>الدفع باستخدام البطاقة البنكية من خلال رابط الدفع الآمن.</p><a className="wallet-action" href={storeConfig.payments.card_payment_url} target="_blank" rel="noreferrer">الانتقال لصفحة الدفع <span>↗</span></a></div></section>}<aside className="wallets-instructions"><div className="wallet-instructions-icon">♡</div><div><h3>بعد إتمام التحويل</h3><p>احتفظ بإيصال الدفع، ثم أرسل صورة الإيصال مع رقم الطلب حتى نتمكن من مراجعة التحويل وتأكيده.</p><a href={'https://wa.me/'+String(storeConfig.contact?.whatsapp||'01288089942').replace(/\D/g,'').replace(/^0/,'20')} target="_blank" rel="noreferrer">إرسال إثبات الدفع عبر واتساب <span>↗</span></a></div></aside></div></main><footer>M&amp;A Gifts · Made with Love, Just for You ♡</footer></div>
 if(isPaymentRoute)return paymentOrder?<PaymentPage order={paymentOrder} settings={storeConfig} onBack={()=>navigate('/')} onComplete={()=>{localStorage.removeItem('ma-current-payment-order');setTrackNumber(paymentOrder.order_number);setTrackMessage('تم تسجيل إفادتك بإتمام التحويل. الدفع الآن بانتظار مراجعة المتجر.');setPaymentOrder(null);navigate('/track')}}/>:<div className="auth-gate" dir="rtl"><section className="auth-welcome-card"><h2>تفاصيل الطلب غير متاحة</h2><p>ارجعي لحسابك وراجعي طلباتك، أو ابدئي طلبًا جديدًا.</p><button className="add-btn" onClick={()=>navigate('/')}>العودة للمتجر</button></section></div>
 return <div className="site-shell" style={{backgroundColor:storeConfig.branding?.background_color||undefined,fontFamily:storeConfig.branding?.font_family||undefined,height:undefined,["--ma-drawer-font-size" as any]:(menuConfig.font_size||storeConfig.branding?.drawer_font_size||14)+'px',["--ma-primary" as any]:storeConfig.branding?.primary_color||"#5a3047",["--ma-secondary" as any]:storeConfig.branding?.secondary_color||"#4b263b",["--ma-accent" as any]:storeConfig.branding?.accent_color||"#d7b58a"} as any}>
  <div className="topbar"><div className="socials"><a href={storeConfig.social?.tiktok||"https://www.tiktok.com/@ma.gifts.made.wit?_r=1&_t=ZS-9BYHlN6uWpw"} target="_blank" rel="noreferrer" aria-label="TikTok"><Music2/></a><a href={"https://wa.me/"+String(storeConfig.contact?.whatsapp||"201288089942").replace(/\D/g,"")} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle/></a><a href={storeConfig.social?.instagram||"https://www.instagram.com/m_a_gifts_made_with_love?lqvp=OXpvOGpsMDhkamZm"} target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram/></a><a href={storeConfig.social?.facebook||"https://www.facebook.com/share/1CPtxLhLxQ/"} target="_blank" rel="noreferrer" aria-label="Facebook"><Facebook/></a></div><div className="top-love">♥ Made with Love · Just for You ♥</div><div className="top-links"><a href="#track"><Truck size={15}/>{t.track}</a><a href="#account" onClick={e=>{e.preventDefault();setMenuOpen(true)}}><UserRound size={15}/>{session?.user?.email||t.login}</a></div></div>
  <header className="main-header" style={{...(storeConfig.branding?.header_height?{height:storeConfig.branding.header_height+"px"}:{})}}><button className="icon-btn mobile-menu" onClick={()=>setMenuOpen(true)} aria-label="Open menu"><Menu/></button><button className="cart-btn" onClick={()=>setCartOpen(true)} aria-label="Shopping bag"><ShoppingBag/><b>{cartCount}</b></button><div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder={t.search}/></div><a className="brand" href="#"><span><strong>{storeConfig.content?.store_name||"M&A Gifts"}</strong><small>{storeConfig.content?.tagline||"Made with Love, Just for You ♡"}</small></span></a><nav className="desktop-nav"><a className={isHomeRoute?'active':''} href="/" onClick={e=>{e.preventDefault();navigate('/')}}>{t.home}</a><a href="/shop" onClick={e=>{e.preventDefault();navigate('/shop')}}>{t.products}<ChevronDown/></a><a href="/occasions" onClick={e=>{e.preventDefault();navigate('/occasions')}}>{t.occasions}<ChevronDown/></a><a href="/about" onClick={e=>{e.preventDefault();navigate('/about')}}>{t.about}</a><a href="/contact" onClick={e=>{e.preventDefault();navigate('/contact')}}>{t.contact}</a></nav><select aria-label="Language" className="language" value={locale} onChange={e=>setLocale(e.target.value)}>{localeNames.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></header>
  {menuOpen&&<div className="drawer-backdrop" onClick={()=>setMenuOpen(false)}><aside className="drawer" onClick={e=>e.stopPropagation()}><div className="drawer-top"><div className="drawer-brand">M&A Gifts<small>Made with Love, Just for You ♡</small></div><button className="icon-btn close" onClick={()=>setMenuOpen(false)} aria-label="Close menu"><X/></button></div><section className="drawer-account">{session?.user?<><div className="drawer-avatar"><UserRound/></div><div className="drawer-account-copy"><strong>{accountName}</strong><small>{session.user.email}</small><span>{isAdmin?(isArabic?'حساب المالكة':'Owner account'):(isArabic?'حسابك':'Customer account')}</span></div><button className="drawer-account-link" onClick={()=>{setMenuOpen(false);setAccountOpen(true)}}>{isArabic?'حسابك':'Your account'} <span>›</span></button><button className="drawer-signout" onClick={signOut}><LogOut size={16}/>{isArabic?'تسجيل الخروج':'Sign out'}</button></>:<><div className="drawer-avatar"><UserRound/></div><div className="drawer-account-copy"><strong>{isArabic?'أهلاً بيكي في M&A Gifts':'Welcome to M&A Gifts'}</strong><small>{isArabic?'سجّلي الدخول لمتابعة حسابك وطلباتك':'Sign in to manage your account and orders'}</small></div><button className="drawer-signin" onClick={()=>{setMenuOpen(false);setAuthMode('signin');setAuthOpen(true)}}>{isArabic?'تسجيل الدخول':'Sign in'}</button></>}</section><nav className="drawer-links">{menuConfig.items.filter((item:any)=>item.enabled!==false&&!item.parent_id).map((item:any)=>{const external=/^https:\/\//i.test(item.href||'');const safeHref=external||String(item.href||'').startsWith('/')?item.href:'#';return <div className="drawer-link-group" key={item.id}><a href={safeHref} target={external?'_blank':undefined} rel={external?'noreferrer':undefined} onClick={e=>{if(!external){e.preventDefault();navigate(safeHref)}}}>{isArabic?(item.label_ar||item.label_en):(item.label_en||item.label_ar)}<span>‹</span></a>{menuConfig.items.filter((child:any)=>child.enabled!==false&&child.parent_id===item.id).map((child:any)=>{const childExternal=/^https:\/\//i.test(child.href||'');const childHref=childExternal||String(child.href||'').startsWith('/')?child.href:'#';return <a className="drawer-sub-link" key={child.id} href={childHref} target={childExternal?'_blank':undefined} rel={childExternal?'noreferrer':undefined} onClick={e=>{if(!childExternal){e.preventDefault();navigate(childHref)}}}>{isArabic?(child.label_ar||child.label_en):(child.label_en||child.label_ar)}<span>‹</span></a>})}</div>})}</nav><div className="drawer-footer">M&A Gifts <span>♡</span></div></aside></div>}
  <main id="home">
   {isHomeRoute ? <>

   <section className="hero hero-image-only" aria-label="M&A Gifts banner" style={storeConfig.branding?.hero_image_url?{backgroundImage:"url("+storeConfig.branding.hero_image_url+")",backgroundSize:"cover",backgroundPosition:"center"}:{}}/>
   <div className="home-cart-shortcut"><button className="home-cart-button" onClick={()=>setCartOpen(true)}><ShoppingBag/><span>{isArabic?'سلة المشتريات':'Shopping bag'}</span><b>{cartCount}</b></button></div>

   <section className="category-section" id="categories"><div className="section-heading"><span></span><h2>♡ {isArabic?'اختاروا هديتكم':'Find Your Gift'} ♡</h2><span></span></div><div className="category-row home-gender-row">{['gifts-for-her','gifts-for-him'].map((slug,i)=>{const c=categories.find(item=>item.slug===slug);return c?<a className="category-card home-gender-card" href={'/category/'+slug} onClick={e=>{e.preventDefault();navigate('/category/'+slug)}} key={c.id}>{c.image_url?<img src={c.image_url} alt=""/>:<div className={'category-art art-'+i}><Gift/></div>}<strong>{isArabic?(i===0?'هدايا نسائية':'هدايا رجالية'):(i===0?'Gifts for Her':'Gifts for Him')}</strong></a>:null})}</div></section>
   <a className="home-custom-banner" href="/custom-gift" onClick={e=>{e.preventDefault();navigate('/custom-gift')}}><span className="home-custom-icon"><Gift/></span><span className="home-custom-copy"><strong>{isArabic?'صمّموا هديتكم بنفسكم':'Create Your Gift'}</strong><small>{isArabic?'لأنكم تستحقون الأفضل':'Because You Deserve the Best'}</small></span><span className="home-custom-arrow">‹</span></a>
   {(storeConfig.branding?.home_gallery||[]).length>0&&<section className="home-gallery" aria-label="M&A Gifts gallery"><div className="section-heading"><span></span><h2>♡ {isArabic?'تفاصيل من عالم M&A Gifts':'A glimpse of M&A Gifts'} ♡</h2><span></span></div><div className="home-gallery-stack">{(storeConfig.branding.home_gallery as string[]).map((url:string,i:number)=><figure className="home-gallery-story" key={url}><img src={url} alt={'M&A Gifts collection '+(i+1)}/></figure>)}</div></section>}
   <section className="benefits-promo" aria-label={isArabic?'مميزات المتجر':'Store benefits'}>
    <div className="benefit-item"><Gift/><span>{t.benefit1}</span></div>
    <div className="benefit-item"><ShieldCheck/><span>{t.benefit2}</span></div>
    <div className="benefit-item"><Truck/><span>{t.benefit3}</span></div>
    <div className="benefit-item"><Headphones/><span>{t.benefit4}</span></div>
    <a className="benefit-promo-card" href="/custom-gift" onClick={e=>{e.preventDefault();navigate('/custom-gift')}}>
     <span>{isArabic?'لأنك تستحقين الأفضل':'Because You Deserve the Best'} ♡</span><Gift/>
    </a>
   </section>
   <footer className="store-footer">
    <div className="footer-ribbon footer-ribbon-left">♡</div>
    <a className="footer-brand" href="/" onClick={e=>{e.preventDefault();navigate('/')}}>
     {storeConfig.branding?.logo_url?<img src={storeConfig.branding.logo_url} alt="M&A Gifts"/>:<span className="footer-brand-mark">🎀</span>}
     <span><strong>{storeConfig.content?.store_name||'M&A Gifts'}</strong><small>{storeConfig.content?.tagline||'Made with Love, Just for You ♡'}</small></span>
    </a>
    <div className="footer-ribbon footer-ribbon-right">♡</div>
   </footer>
  
   </> : currentPath==='/custom-gift' ? <section className="route-page custom-gift-page">
    <div className="route-breadcrumb"><a href="/" onClick={e=>{e.preventDefault();navigate('/')}}>{t.home}</a> / {isArabic?'اختاري مكونات هديتك':'Choose Your Gift Components'}</div>
    <div className="section-heading"><span></span><h1>{isArabic?'لأنكم تستحقون الأفضل، صمّموا هديتكم بأنفسكم ♥️🎀':'Because You Deserve the Best — Create Your Own Gift ♥️🎀'}</h1><span></span></div>
    <p className="custom-gift-intro">{isArabic?'اختاروا الجودة التي تناسب ذوقكم وميزانيتكم، وصمّموا هديتكم بطريقتكم':'Choose the quality that suits your taste and budget, and build your gift your way.'}</p>
    <div className="category-row custom-gift-categories">{categories.filter(c=>c.parent_id===categories.find(p=>p.slug==='create-your-gift')?.id).map((c,i)=><a className="category-card" href={'/category/'+c.slug} onClick={e=>{e.preventDefault();navigate('/category/'+c.slug)}} key={c.id}>{c.image_url?<img src={c.image_url} alt=""/>:<div className={'category-art art-'+(i+3)}><Gift/></div>}<strong>{categoryLabel(isArabic?c.name_ar:c.name_en)}</strong></a>)}</div>
   </section> : routeCategory ? <section className="route-page category-route">
    <div className="route-breadcrumb"><a href="/" onClick={e=>{e.preventDefault();navigate('/')}}>{t.home}</a> / {categoryLabel(isArabic?routeCategory.name_ar:routeCategory.name_en)}</div>
    <div className="section-heading"><span></span><h1>{categoryLabel(isArabic?routeCategory.name_ar:routeCategory.name_en)}</h1><span></span></div>
    {(routeCategory.slug==='gifts-for-her'||routeCategory.slug==='gifts-for-him')&&<div className="gender-category-intro"><p>{isArabic?'تصفّحوا مجموعتنا واختاروا التفاصيل والجودة المناسبة لهديتكم':'Explore the collection and choose the style and quality that feel just right.'}</p><div className="gender-subcategory-grid">{['original-products','mirror-products','high-copy-products','copy-products','local-brands','accessories','stainless-steel-accessories','fashion-clothing'].map((slug,i)=>{const c=categories.find(item=>item.slug===slug);return c?<a className="gender-subcategory-card" href={'/category/'+slug} onClick={e=>{e.preventDefault();navigate('/category/'+slug)}} key={c.id}><span className="gender-subcategory-icon"><Gift/></span><strong>{slug==='original-products'?'Original':slug==='mirror-products'?'Mirror':slug==='high-copy-products'?'High Copy':slug==='copy-products'?'Copy':slug==='local-brands'?'Local Brands':slug==='accessories'?(isArabic?'إكسسوارات وساعات ونظارات':'Accessories, Watches & Eyewear'):slug==='stainless-steel-accessories'?(isArabic?'إكسسوارات ستانلس ستيل':'Stainless Steel Accessories'):(isArabic?'الأزياء والملابس':'Fashion & Clothing')}</strong></a>:null})}</div></div>}{categories.some(c=>c.parent_id===routeCategory.id)&&<div className="category-row route-subcategories">{categories.filter(c=>c.parent_id===routeCategory.id).map((c,i)=><a className="category-card" href={'/category/'+c.slug} onClick={e=>{e.preventDefault();navigate('/category/'+c.slug)}} key={c.id}>{c.image_url?<img src={c.image_url} alt=""/>:<div className={'category-art art-'+i}><Gift/></div>}<strong>{categoryLabel(isArabic?c.name_ar:c.name_en)}</strong></a>)}</div>}
    {routeProducts.length?<div className="product-grid">{routeProducts.map(p=><article className="product-card" key={p.id}><a className="product-detail-link" href={'/product/'+p.slug} onClick={e=>{e.preventDefault();navigate('/product/'+p.slug)}}><div className="product-image">{p.images?.[0]?<img src={p.images[0]} alt={isArabic?p.name_ar:p.name_en}/>:<div className="product-placeholder"><Gift/><small>M&A Gifts</small></div>}</div><h3>{productLabel(isArabic?p.name_ar:p.name_en)}</h3></a><p>{getPriceRange(p)?.min?money(getPriceRange(p)!.min,currentStoreCurrency):(isArabic?'السعر غير متاح لهذه العملة':'Price unavailable for this currency')}</p><button className="add-btn" disabled={!getPriceRange(p)} onClick={()=>addToCart(p)}><ShoppingBag size={15}/> {isArabic?'أضف إلى السلة':'Add to bag'}</button></article>)}</div>:<div className="empty-state"><div className="empty-gift"><Gift/></div><h3>{t.empty}</h3><p>{t.emptySub}</p></div>}
   </section> : routeProduct ? <section className="route-page product-detail-page">
    <div className="route-breadcrumb"><a href="/" onClick={e=>{e.preventDefault();navigate('/')}}>{t.home}</a> / <a href="/shop" onClick={e=>{e.preventDefault();navigate('/shop')}}>{t.products}</a> / {productLabel(isArabic?routeProduct.name_ar:routeProduct.name_en)}</div>
     <div className="product-detail-layout"><div className="product-detail-image">{routeProduct.images?.[0]?<img src={routeProduct.images[0]} alt={isArabic?routeProduct.name_ar:routeProduct.name_en}/>:<div className="product-placeholder"><Gift/><small>M&A Gifts</small></div>}</div><div className="product-detail-info"><span className="eyebrow">M&A GIFTS</span><h1>{productLabel(isArabic?routeProduct.name_ar:routeProduct.name_en)}</h1>{routeProduct.slug==='luxury-pink-self-care-box'?<><p className="luxury-product-short">دلع وجمال في بوكس واحد… تشكيلة عناية من أشهر البراندات، بتغليف وردي فاخر يليق بهدية مميزة 🎀</p><div className="luxury-product-description"><h3>عن البوكس</h3><p>بوكس دلع وجمال متكامل، بيجمع منتجات العناية بالشعر والجسم والبشرة من L’Oréal Elvive وDove وNIVEA، بالإضافة لإكسسوارات العناية وتغليف وردي أنيق يخلي الهدية مميزة جدًا. مناسب لتدليل نفسك أو لإهدائه لشخص غالي.</p><p>تقدري تغيري المنتجات أو البراندات أو عدد القطع حسب ذوقك وميزانيتك.</p></div><div className="luxury-options"><h3>اختاري حجم البوكس</h3><div className="luxury-option-grid"><button type="button" className={luxuryCount==='5'?'active':''} onClick={()=>{setLuxuryCount('5');setLuxuryQuality('Original')}}><strong>5 منتجات</strong><span>2,500 جنيه · Original</span></button><button type="button" className={luxuryCount==='10'?'active':''} onClick={()=>{setLuxuryCount('10');setLuxuryQuality('Original')}}><strong>10 منتجات</strong><span>4,500 جنيه · Original</span></button><button type="button" className={luxuryCount==='full'?'active':''} onClick={()=>setLuxuryCount('full')}><strong>البوكس الكامل</strong><span>اختاري الجودة</span></button></div><h3>اختاري الجودة</h3><div className="luxury-quality-list">{(luxuryCount==='full'?[['Original','12,500'],['Mirror','4,500'],['High Copy','3,500'],['Copy','2,500']]:[['Original',luxuryCount==='5'?'2,500':'4,500']]).map(([q,price])=><button type="button" className={luxuryQuality===q?'active':''} onClick={()=>setLuxuryQuality(q)} key={q}><span>{q}</span><strong>{price} جنيه</strong></button>)}</div><p className="luxury-selected-price">السعر: {money(luxuryCount==='5'?2500:luxuryCount==='10'?4500:({Original:12500,Mirror:4500,'High Copy':3500,Copy:2500} as Record<string,number>)[luxuryQuality]||12500,'EGP')}</p></div><div className="luxury-payment-note">💳 الدفع مسبق بالكامل قبل تجهيز الأوردر.</div><button className="add-btn" onClick={()=>{const price=luxuryCount==='5'?2500:luxuryCount==='10'?4500:({Original:12500,Mirror:4500,'High Copy':3500,Copy:2500} as Record<string,number>)[luxuryQuality]||12500;const variant={...routeProduct,id:routeProduct.id+'-'+luxuryCount+'-'+luxuryQuality,price,name_ar:routeProduct.name_ar+' · '+(luxuryCount==='full'?'البوكس الكامل':luxuryCount+' منتجات')+' · '+luxuryQuality,name_en:routeProduct.name_en+' · '+(luxuryCount==='full'?'Full Box':luxuryCount+' products')+' · '+luxuryQuality};addToCart(variant)}}><ShoppingBag size={16}/>أضيفي اختيارك إلى السلة</button></>:<><p>{(isArabic?routeProduct.description_ar:routeProduct.description_en)|| (isArabic?'هدية مختارة بعناية من M&A Gifts.':'A thoughtful gift, carefully selected by M&A Gifts.')}</p>{(()=>{const opts=routeProduct.translations?.quality_options||{};const enabled=Object.entries(opts).filter(([,v]:any)=>v?.enabled&&Number(v.min)>0&&Number(v.max)>=Number(v.min));if(!enabled.length)return <><strong className="product-detail-price">{getPriceRange(routeProduct)?.min?money(getPriceRange(routeProduct)!.min,currentStoreCurrency):(isArabic?'السعر غير متاح لهذه العملة':'Price unavailable for this currency')}</strong><button className="add-btn" disabled={!getPriceRange(routeProduct)} onClick={()=>addToCart(routeProduct)}><ShoppingBag size={16}/>{isArabic?'أضف إلى السلة':'Add to bag'}</button></>;const q=opts[luxuryQuality]&&opts[luxuryQuality].enabled?luxuryQuality:String(enabled[0][0]);const selected=opts[q];const selectedRange=getPriceRange(routeProduct,q);const low=selectedRange?.min??0,high=selectedRange?.max??0;return <div className="ma-store-quality"><h3>{isArabic?'اختاري الجودة المناسبة':'Choose your preferred quality'}</h3><div className="ma-store-quality-options">{enabled.map(([key,v]:any)=><button type="button" key={key} disabled={!getPriceRange(routeProduct,String(key))} className={q===key?'active':''} onClick={()=>setLuxuryQuality(key)}><b>{key==='Original'?'أوريجينال':key==='Mirror'?'ميرور':key==='High Copy'?'هاي كوبي':key==='Economic'?'اقتصادي':'كوبي'}</b><span>{getPriceRange(routeProduct,String(key))?money(getPriceRange(routeProduct,String(key))!.min,currentStoreCurrency)+' – '+money(getPriceRange(routeProduct,String(key))!.max,currentStoreCurrency):(isArabic?'غير متاح بهذه العملة':'Unavailable')}</span></button>)}</div><strong className="product-detail-price">{isArabic?'السعر يبدأ من ':'From '}{selectedRange?money(low,currentStoreCurrency):(isArabic?'السعر غير محدد لهذه العملة':'No price configured for this currency')}{selectedRange&&high!==low?' – '+money(high,currentStoreCurrency):''}</strong><small>{isArabic?'يتم تأكيد السعر النهائي قبل تجهيز الطلب.':'Final price is confirmed before preparation.'}</small><button className="add-btn" disabled={!selectedRange} onClick={()=>addToCart({...routeProduct,price:low,currency:currentStoreCurrency,selected_quality:q,display_min:low,display_max:high,name_ar:routeProduct.name_ar+' · '+q,name_en:routeProduct.name_en+' · '+q})}><ShoppingBag size={16}/>{isArabic?'أضف اختيارك إلى السلة':'Add selection to bag'}</button></div>})()}</>}<button className="text-back-link" onClick={()=>navigate('/shop')}>{isArabic?'العودة للتسوق':'Back to shopping'}</button></div></div>
   </section> : isShopRoute ? <section className="route-page"><div className="route-breadcrumb"><a href="/" onClick={e=>{e.preventDefault();navigate('/')}}>{t.home}</a> / {t.products}</div><div className="section-heading"><span></span><h1>{currentPath==='/occasions'?t.occasions:t.products}</h1><span></span></div><div className="category-row route-subcategories">{categories.filter(c=>!c.parent_id).map((c,i)=><a className="category-card" href={'/category/'+c.slug} onClick={e=>{e.preventDefault();navigate('/category/'+c.slug)}} key={c.id}>{c.image_url?<img src={c.image_url} alt=""/>:<div className={'category-art art-'+i}><Gift/></div>}<strong>{categoryLabel(isArabic?c.name_ar:c.name_en)}</strong></a>)}</div><div className="product-grid">{displayProducts.map(p=><article className="product-card" key={p.id}><a className="product-detail-link" href={'/product/'+p.slug} onClick={e=>{e.preventDefault();navigate('/product/'+p.slug)}}><div className="product-image">{p.images?.[0]?<img src={p.images[0]} alt=""/>:<div className="product-placeholder"><Gift/></div>}</div><h3>{productLabel(isArabic?p.name_ar:p.name_en)}</h3></a><p>{getPriceRange(p)?.min?money(getPriceRange(p)!.min,currentStoreCurrency):(isArabic?'السعر غير متاح لهذه العملة':'Price unavailable for this currency')}</p><button className="add-btn" disabled={!getPriceRange(p)} onClick={()=>addToCart(p)}>{isArabic?'أضف إلى السلة':'Add to bag'}</button></article>)}</div></section> : <section className="route-page simple-route-page"><div className="route-breadcrumb"><a href="/" onClick={e=>{e.preventDefault();navigate('/')}}>{t.home}</a> / {routePageTitle}</div><div className="section-heading"><span></span><h1>{routePageTitle}</h1><span></span></div>{currentPath==='/about'?<p>{isArabic?(storeConfig.content?.about_ar||'M&A Gifts متجر هدايا ومنتجات تجميل وعناية بالبشرة وعطور وإكسسوارات وهدايا شخصية. بنختار التفاصيل بعناية علشان كل هدية تناسب ذوقك ومناسبتك وميزانيتك.'):(storeConfig.content?.about_en||'M&A Gifts brings together thoughtful gifts, beauty and skincare, fragrances, accessories and personalized gifts for every style and occasion.')}</p>:currentPath==='/contact'?<div className="route-contact-links"><a href={'https://wa.me/'+String(storeConfig.contact?.whatsapp||'201288089942').replace(/\D/g,'')} target="_blank" rel="noreferrer"><MessageCircle/> واتساب · {storeConfig.contact?.whatsapp||'01288089942'}</a><a href={storeConfig.social?.facebook||'https://www.facebook.com/share/1CPtxLhLxQ/'} target="_blank" rel="noreferrer"><Facebook/> Facebook</a><a href={storeConfig.social?.instagram||'https://www.instagram.com/m_a_gifts_made_with_love?lqvp=OXpvOGpsMDhkamZm'} target="_blank" rel="noreferrer"><Instagram/> Instagram</a><a href={storeConfig.social?.tiktok||'https://www.tiktok.com/@ma.gifts.made.wit?_r=1&_t=ZS-9BYHlN6uWpw'} target="_blank" rel="noreferrer"><Music2/> TikTok</a></div>:currentPath==='/track'?<div className="track-order-area"><p>{isArabic?'اكتبي رقم الطلب لمتابعة حالته. حفاظًا على خصوصية بياناتك، لازم تكوني مسجلة الدخول بنفس الحساب اللي اتعمل منه الطلب.':'Enter your order number to view its status. For privacy, you must be signed in with the account that placed the order.'}</p><form className="checkout-form track-form" onSubmit={lookupOrder}><label>{isArabic?'رقم الطلب':'Order number'}<input value={trackNumber} onChange={e=>setTrackNumber(e.target.value)} placeholder="MA-XXXXXXXXXX" required/></label><button className="add-btn auth-submit" disabled={trackLoading}>{trackLoading?(isArabic?'جاري البحث…':'Searching…'):(isArabic?'تتبّع الطلب':'Track order')}</button></form>{trackMessage&&<p className="checkout-notice" role="status">{trackMessage}</p>}{trackResult&&<article className="payment-instructions track-result"><strong>{isArabic?'تفاصيل طلبك':'Your order details'}</strong><p>{isArabic?'رقم الطلب: ':'Order number: '}{trackResult.order_number}</p><p>{isArabic?'آخر تحديث: ':'Latest update: '}{({pending:'تم استلام الطلب',confirmed:'تم تأكيد الطلب',processing:'الهدية قيد الإعداد والتغليف',shipped:'خرجت الشحنة للتوصيل',delivered:'تم التسليم',cancelled:'تم إلغاء الطلب'} as Record<string,string>)[trackResult.status]||trackResult.status}</p><p>{isArabic?'حالة الدفع: ':'Payment: '}{trackResult.payment_status==='paid'?(isArabic?'تم تأكيد الدفع':'Paid'):(isArabic?'بانتظار مراجعة التحويل':'Payment pending')}</p><p>{isArabic?'مدة التوصيل المتوقعة: ':'Estimated delivery: '}{trackResult.delivery_min_days??3} – {trackResult.delivery_max_days??5} {isArabic?'أيام عمل':'business days'}</p>{trackResult.estimated_delivery_date&&<p>{isArabic?'موعد الوصول المتوقع: ':'Estimated arrival: '}{new Date(trackResult.estimated_delivery_date+'T12:00:00').toLocaleDateString(locale)}</p>}{trackResult.shipped_at&&<p>{isArabic?'خرجت الشحنة يوم: ':'Shipped: '}{new Date(trackResult.shipped_at).toLocaleString(locale)}</p>}{(trackResult.delivery_window_start||trackResult.delivery_window_end)&&<p>{isArabic?'موعد وصول المندوب: ':'Delivery window: '}{[trackResult.delivery_window_start,trackResult.delivery_window_end].filter(Boolean).map((v:string)=>String(v).slice(0,5)).join(' – ')}</p>}{trackResult.tracking_note&&<p>{isArabic?'تحديث من المتجر: ':'Store update: '}{trackResult.tracking_note}</p>}<p>{isArabic?'الإجمالي: ':'Total: '}{Number(trackResult.total).toLocaleString(locale)} {trackResult.currency}</p><small>{new Date(trackResult.created_at).toLocaleString(locale)}</small></article>}</div>:currentPath==='/policies'?<div className="policy-faq-content"><section><h2>{isArabic?'سياسة الاستبدال والاسترجاع':'Exchange & Return Policy'}</h2><p>{isArabic?(storeConfig.content?.policy_returns_ar||'طلبات M&A Gifts غير متاحة للاستبدال أو الاسترجاع بعد تأكيدها وتجهيزها، نظرًا لطبيعة الهدايا والمنتجات التي يتم تجهيزها حسب الطلب. ويُرجى مراجعة تفاصيل المنتج والجودة والسعر والعنوان قبل إتمام الطلب. وتظل الحقوق القانونية الإلزامية للمستهلك محفوظة، ولا تمس هذه السياسة أي حق لا يجوز التنازل عنه بموجب القانون المعمول به.'):(storeConfig.content?.policy_returns_en||'M&A Gifts orders are not eligible for voluntary exchanges or returns once confirmed and prepared, due to the customized and made-to-order nature of the gifts. Please review product details, quality, price and delivery address before placing an order. Mandatory consumer rights remain fully reserved; this policy does not limit any right that cannot legally be waived.')}</p></section><section><h2>{isArabic?'الأسئلة الشائعة':'Frequently Asked Questions'}</h2><h3>{isArabic?(storeConfig.content?.faq_cancel_q_ar||'هل يمكن إلغاء الطلب بعد تأكيده؟'):(storeConfig.content?.faq_cancel_q_en||'Can I cancel after confirmation?')}</h3><p>{isArabic?(storeConfig.content?.faq_cancel_a_ar||'تواصلي مع خدمة العملاء فورًا. إمكانية الإلغاء تعتمد على مرحلة تجهيز الطلب والحقوق القانونية المقررة.'):(storeConfig.content?.faq_cancel_a_en||'Contact customer support immediately. Cancellation depends on the preparation stage and applicable legal rights.')}</p><h3>{isArabic?(storeConfig.content?.faq_payment_q_ar||'هل يوجد دفع عند الاستلام؟'):(storeConfig.content?.faq_payment_q_en||'Is cash on delivery available?')}</h3><p>{isArabic?(storeConfig.content?.faq_payment_a_ar||'لا، يتم سداد قيمة الطلب بالكامل مقدمًا قبل بدء التجهيز.'):(storeConfig.content?.faq_payment_a_en||'No. Orders are fully prepaid before preparation begins.')}</p><h3>{isArabic?(storeConfig.content?.faq_shipping_q_ar||'كيف أعرف رسوم ومدة التوصيل؟'):(storeConfig.content?.faq_shipping_q_en||'How do I know delivery fees and timing?')}</h3><p>{isArabic?(storeConfig.content?.faq_shipping_a_ar||'اختاري الدولة والمنطقة أثناء إتمام الطلب، وستظهر رسوم الشحن والمدة التقديرية قبل التأكيد. المدد خارج مصر تقديرية لحين الاتفاق النهائي مع شركة الشحن.'):(storeConfig.content?.faq_shipping_a_en||'Select your country and area at checkout to see the delivery fee and estimated delivery window before confirmation. Estimates outside Egypt remain subject to final courier arrangements.')}</p></section></div>:<p>{isArabic?'اختاري المنتجات والتفاصيل المناسبة لهديتك.':'Choose the products and details for your gift.'}</p>}<button className="text-back-link" onClick={()=>navigate('/')} >{isArabic?'العودة للرئيسية':'Back to home'}</button></section>}
  </main>
  <footer id="contact" className="compact-store-footer" style={{...(storeConfig.branding?.footer_image_url?{backgroundImage:"linear-gradient(#3c2034dd,#3c2034dd),url("+storeConfig.branding.footer_image_url+")",backgroundSize:"cover",backgroundPosition:"center"}:{})}}><nav className="footer-links"><a href="/about" onClick={e=>{e.preventDefault();navigate("/about")}}>{t.about}</a><a href="/contact" onClick={e=>{e.preventDefault();navigate("/contact")}}>{t.contact}</a><a href="/track" onClick={e=>{e.preventDefault();navigate("/track")}}>{t.track}</a><a href="/policies" onClick={e=>{e.preventDefault();navigate("/policies")}}>{isArabic?'السياسات والأسئلة الشائعة':'Policies & FAQs'}</a></nav><small className="footer-legal">© 2027 M&A Gifts. Founded &amp; owned by Mirna Mamdouh.</small><span className="db-indicator">{dbStatus==='connected'?'● Live store data':dbStatus==='loading'?'Connecting…':'Preview mode'}</span></footer>
  {cartOpen&&<div className="drawer-backdrop cart-backdrop" onClick={()=>setCartOpen(false)}><aside className="cart-panel" onClick={e=>e.stopPropagation()}>
   <div className="cart-heading"><h2>{isArabic?'سلة المشتريات':'Your shopping bag'} ({cartCount})</h2><button className="icon-btn" onClick={()=>setCartOpen(false)} aria-label="Close"><X/></button></div>
   {cartItems.length===0?<div className="cart-empty"><ShoppingBag/><p>{isArabic?'السلة لسه فاضية':'Your bag is empty'}</p></div>:<>
    <div className="cart-lines">{cartItems.map(item=><article className="cart-line" key={item.product.id+'-'+(item.product.selected_quality||'')}>
     {item.product.images?.[0]?<img src={item.product.images[0]} alt=""/>:<div className="cart-thumb"><Gift/></div>}
     <div className="cart-line-info"><strong>{productLabel(isArabic?item.product.name_ar:item.product.name_en)}</strong><span>{money(getProductPrice(item.product,item.product.selected_quality),currentStoreCurrency)}</span>
      <div className="quantity-control"><button onClick={()=>changeCartQuantity(item.product.id,-1,item.product.selected_quality)} aria-label="Decrease quantity">−</button><b>{item.quantity}</b><button onClick={()=>changeCartQuantity(item.product.id,1,item.product.selected_quality)} aria-label="Increase quantity">+</button></div>
     </div>
     <button className="remove-line" onClick={()=>setCartItems(items=>items.filter(x=>!(x.product.id===item.product.id&&(x.product.selected_quality||'')===(item.product.selected_quality||''))))}>{isArabic?'حذف':'Remove'}</button>
    </article>)}</div>
    <p className="cart-note">{isArabic?'راجع المنتجات والكميات قبل الانتقال لإتمام الطلب.':'Review your items and quantities before checkout.'}</p>
    <button className="add-btn cart-checkout" onClick={()=>{setCartOpen(false);if(!session){setAuthOpen(true)}else{setCheckoutMessage('');setCheckoutOpen(true)}}}>{isArabic?'متابعة لإتمام الطلب':'Continue to checkout'}</button>
   </>}
  </aside></div>}
  {checkoutOpen&&<div className="drawer-backdrop checkout-backdrop" onClick={()=>setCheckoutOpen(false)}><section className="checkout-panel" role="dialog" aria-modal="true" aria-label={isArabic?'إتمام الطلب':'Checkout'} onClick={e=>e.stopPropagation()}>
   <div className="cart-heading"><h2>{isArabic?'بيانات التوصيل':'Delivery details'}</h2><button className="icon-btn" onClick={()=>setCheckoutOpen(false)} aria-label="Close"><X/></button></div>
   <div className="checkout-summary"><strong>{isArabic?'ملخص السلة':'Order summary'}</strong>{cartItems.map(item=><div key={item.product.id}><span>{isArabic?item.product.name_ar:item.product.name_en} × {item.quantity}</span><b>{money(getProductPrice(item.product,item.product.selected_quality)*item.quantity,currentStoreCurrency)}</b></div>)}<div className="checkout-total"><strong>{isArabic?'إجمالي المنتجات':'Products subtotal'}</strong><strong>{money(cartItems.reduce((sum,item)=>sum+getProductPrice(item.product,item.product.selected_quality)*item.quantity,0),currentStoreCurrency)}</strong></div><div className="checkout-total"><span>{isArabic?'الشحن':'Delivery'}</span><strong>{isFreeShippingOrder?(isOriginalMirrorOrder?(isArabic?'شحن مجاني لطلبات Original وMirror فقط':'Free shipping for Original and Mirror orders only'):(isArabic?'شحن مجاني للطلبات من 5,500 ج.م فأكثر':'Free shipping for orders of EGP 5,500 or more')):shipping.governorate&&selectedAreaConfig?money(currentShippingFee,currentShippingCurrency):(isArabic?'اختاري الدولة والمنطقة لعرض رسوم الشحن':'Choose country and area to view delivery fee')}</strong></div>{selectedAreaConfig&&<div className="checkout-total"><span>{isArabic?'مدة التوصيل التقديرية':'Estimated delivery'}</span><strong>{selectedAreaConfig.min_days}–{selectedAreaConfig.max_days} {isArabic?'أيام':'days'}</strong></div>}<div className="checkout-total"><strong>{isArabic?'الإجمالي شامل الشحن':'Total including delivery'}</strong><strong>{cartCurrencyMatchesCountry?money(cartSubtotal+currentShippingFee,currentStoreCurrency):(isArabic?'غير متاح لحين ضبط أسعار المنتجات بعملة الدولة':'Unavailable until products are priced in the destination currency')}</strong></div></div>
   <form className="checkout-form" onSubmit={reviewCheckout}>
    <label>{isArabic?'الاسم بالكامل':'Full name'}<input required value={shipping.name} onChange={e=>setShipping({...shipping,name:e.target.value})} autoComplete="name"/></label>
    <div className="checkout-two"><label>{isArabic?'رقم الهاتف':'Phone number'}<input required type="tel" value={shipping.phone} onChange={e=>setShipping({...shipping,phone:e.target.value})} autoComplete="tel"/></label><label>{isArabic?'رقم واتساب':'WhatsApp number'}<input required type="tel" value={shipping.whatsapp} onChange={e=>setShipping({...shipping,whatsapp:e.target.value})} placeholder={isArabic?'رقم عليه واتساب':'WhatsApp number'}/></label></div>
    <div className="checkout-two"><label>{isArabic?'الدولة':'Country'}<select required value={shipping.country} onChange={e=>setShipping({...shipping,country:e.target.value,governorate:'',city:''})} autoComplete="country-name">{supportedCountries.map(([code,country]:any)=><option key={code} value={code}>{isArabic?country.name_ar:country.name_en} ({country.currency})</option>)}</select></label><label>{isArabic?'المنطقة / المحافظة':'Region / Area'}<select required value={shipping.governorate} onChange={e=>setShipping({...shipping,governorate:e.target.value,city:''})} autoComplete="address-level1"><option value="">{isArabic?'اختاري المنطقة':'Choose area'}</option>{Object.entries(selectedCountryConfig?.areas||{}).filter(([,area]:any)=>area?.enabled!==false).map(([area,config]:any)=><option key={area} value={area}>{area} — {Number(config.fee).toLocaleString('en-US')} {config.currency||selectedCountryConfig.currency}</option>)}</select></label></div>
    <label>{isArabic?'المدينة / المركز':'City / District'}<input required list="ma-country-cities" value={shipping.city} onChange={e=>setShipping({...shipping,city:e.target.value})} autoComplete="address-level2"/><datalist id="ma-country-cities">{(selectedAreaConfig?.cities||[]).map((city:string)=><option key={city} value={city}/>)}</datalist></label>
    <label>{isArabic?'العنوان بالتفصيل (الشارع ورقم العقار وعلامة مميزة)':'Detailed address (street, building number and landmark)'}<textarea required rows={3} value={shipping.address} onChange={e=>setShipping({...shipping,address:e.target.value})} autoComplete="street-address"/></label>
    <label>{isArabic?'ملاحظات على الطلب (اختياري)':'Order notes (optional)'}<textarea rows={2} value={shipping.notes} onChange={e=>setShipping({...shipping,notes:e.target.value})}/></label>

    {checkoutMessage&&<p className="checkout-notice" role="status">{checkoutMessage}</p>}
    <button className="add-btn auth-submit" type="submit" disabled={checkoutBusy||!cartCurrencyMatchesCountry}>{checkoutBusy?(isArabic?'جارٍ تأكيد الطلب…':'Placing order…'):(isArabic?'تأكيد الطلب':'Place order')}</button>
    <p className="checkout-footnote">{isArabic?'هنراجع بيانات الطلب وننقلك لصفحة الدفع بعد التأكيد.':'Your order will be validated and you will continue to the payment page.'}</p>
    <p className="checkout-footnote" role="note">{isArabic?'تنويه مهم: لا يتوفر الاستبدال أو الاسترجاع لطلبات M&A Gifts. يُرجى مراجعة تفاصيل الطلب جيدًا قبل التأكيد، مع مراعاة الحقوق التي لا يجوز التنازل عنها قانونًا.':'Important: M&A Gifts does not offer exchanges or returns. Please review your order carefully before confirming, subject to any non-waivable rights under applicable law.'}</p>
   </form>
  </section></div>}
  {authOpen&&<div className="drawer-backdrop auth-backdrop" role="presentation" onClick={()=>setAuthOpen(false)}><section className="auth-modal" role="dialog" aria-modal="true" aria-label={isArabic?'حساب العميل':'Customer account'} onClick={e=>e.stopPropagation()}>
   <button className="icon-btn close" onClick={()=>setAuthOpen(false)} aria-label="Close"><X/></button>
   <h2>{authMode==='signin'?(isArabic?'تسجيل الدخول':'Sign in'):(isArabic?'إنشاء حساب جديد':'Create account')}</h2>
   <p>{isArabic?'أهلاً بيكي في M&A Gifts':'Welcome to M&A Gifts'}</p>
   <form onSubmit={submitAuth}>
    {authMode==='signup'&&<label>{isArabic?'الاسم':'Name'}<input required value={authName} onChange={e=>setAuthName(e.target.value)} autoComplete="name"/></label>}
    <label>{isArabic?'البريد الإلكتروني':'Email'}<input required type="email" value={authEmail} onChange={e=>setAuthEmail(e.target.value)} autoComplete="email"/></label>
    <label>{isArabic?'كلمة المرور':'Password'}<input required minLength={6} type="password" value={authPassword} onChange={e=>setAuthPassword(e.target.value)} autoComplete={authMode==='signin'?'current-password':'new-password'}/></label>
    {authMessage&&<p className="auth-message" role="status">{authMessage}</p>}
    <button className="add-btn auth-submit" disabled={authBusy}>{authBusy?(isArabic?'جاري التنفيذ…':'Please wait…'):(authMode==='signin'?(isArabic?'دخول':'Sign in'):(isArabic?'إنشاء الحساب':'Create account'))}</button>
   </form>
   <button className="auth-switch" onClick={()=>{setAuthMode(authMode==='signin'?'signup':'signin');setAuthMessage('')}}>{authMode==='signin'?(isArabic?'مفيش حساب؟ أنشئي حساب جديد':'New here? Create an account'):(isArabic?'عندك حساب؟ سجلي الدخول':'Already registered? Sign in')}</button>
  </section></div>}
  
  {accountOpen&&session?.user&&<CustomerAccount user={session.user} onClose={()=>setAccountOpen(false)} onSignOut={()=>{setAccountOpen(false);signOut()}}/>}
  {!isOwnerRoute&&<SupportWidget user={session?.user} isArabic={isArabic} onSignIn={()=>{setAuthMode('signin');setAuthOpen(true)}} whatsapp={storeConfig.contact?.whatsapp||'201288089942'}/>}
 </div>
}
export default App