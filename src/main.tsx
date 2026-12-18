import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import BusinessSuite from './BusinessSuite'
import OwnerAssistant from './OwnerAssistant'
import './styles.css'

const rawPath=window.location.pathname
const path=rawPath.length>1&&rawPath.endsWith('/')?rawPath.slice(0,-1):rawPath
const appMeta=path==='/owner'
 ? {manifest:'/manifest-owner.webmanifest',icon:'/ma-owner-icon.svg',title:'M&A Owner — لوحة المالكة',theme:'#4a1025'}
 : path==='/assistant'
 ? {manifest:'/manifest-assistant.webmanifest',icon:'/ma-ai-mascot.svg',title:'M&A Smart Assistant — المساعد الشخصي',theme:'#310b1d'}
 : path==='/business-suite'
 ? {manifest:'/manifest-business-suite.webmanifest',icon:'/ma-business-suite.svg',title:'Mirna Mamdouh Business Suite',theme:'#310b1d'}
 : {manifest:'/manifest-store.webmanifest',icon:'/ma-gifts-store-icon.svg',title:'M&A Gifts | Made with Love, Just for You',theme:'#4a1025'}

let manifest=document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
if(!manifest){manifest=document.createElement('link');manifest.rel='manifest';document.head.appendChild(manifest)}
manifest.href=appMeta.manifest
let touchIcon=document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]')
if(!touchIcon){touchIcon=document.createElement('link');touchIcon.rel='apple-touch-icon';document.head.appendChild(touchIcon)}
touchIcon.href=appMeta.icon
document.title=appMeta.title
document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content',appMeta.theme)

if ('serviceWorker' in navigator && import.meta.env.PROD) {
 navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(error => console.warn('M&A app shell registration failed', error))
}

ReactDOM.createRoot(document.getElementById('root')!).render(
 <React.StrictMode>
  {path==='/business-suite'?<BusinessSuite/>:path==='/assistant'?<OwnerAssistant/>:<App/>}
 </React.StrictMode>
)
