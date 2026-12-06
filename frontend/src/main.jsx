import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider, MetaProvider, ToastProvider } from './lib/contexts';
import { ConfirmProvider } from './components/ui';
import { ThemeProvider } from './lib/theme';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <ThemeProvider>
          <ConfirmProvider>
            <MetaProvider>
              <AuthProvider>
                <App />
              </AuthProvider>
            </MetaProvider>
          </ConfirmProvider>
        </ThemeProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
