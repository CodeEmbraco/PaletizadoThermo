import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter as Router } from 'react-router-dom';
import { Provider } from 'react-redux';
import { installDevModeInterceptors } from './dev/mockApiInterceptor';
import store from './store/store';
import App from './App.jsx'
import './index.css'

installDevModeInterceptors();

ReactDOM.createRoot(document.getElementById('root')).render(
    <Router>
      <Provider store={store}>
        <App />
      </Provider>
    </Router>
)
