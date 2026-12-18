import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import BusinessSuite from './BusinessSuite'
import OwnerAssistant from './OwnerAssistant'
import './styles.css'
const path=window.location.pathname.replace(/\\/+$/,'')||'/'
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{path==='/business-suite'?<BusinessSuite/>:path==='/assistant'?<OwnerAssistant/>:<App/>}</React.StrictMode>)
