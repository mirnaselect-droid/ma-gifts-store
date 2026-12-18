import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import BusinessSuite from './BusinessSuite'
import OwnerAssistant from './OwnerAssistant'
import './styles.css'
const rawPath=window.location.pathname
const path=rawPath.length>1&&rawPath.endsWith('/')?rawPath.slice(0,-1):rawPath
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{path==='/business-suite'?<BusinessSuite/>:path==='/assistant'?<OwnerAssistant/>:<App/>}</React.StrictMode>)
