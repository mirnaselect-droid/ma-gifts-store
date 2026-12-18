import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import BusinessSuite from './BusinessSuite'
import './styles.css'
const root=window.location.pathname.replace(/\\/+$/,'')
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{root==='/business-suite'?<BusinessSuite/>:<App/>}</React.StrictMode>)
