import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/nunito';
import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './App';
import { initAccount } from './lib/account';

initAccount();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
