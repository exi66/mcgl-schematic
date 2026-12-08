import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import '@/lib/i18n';
import './index.css';
import { loadGameData } from './blocks/game-data';

void loadGameData(import.meta.env.BASE_URL).then(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
