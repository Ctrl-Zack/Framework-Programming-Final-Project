import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
// Registers the liquid glass custom elements (lg-switch, lg-slider, lg-segmented), once (ADR-075).
import './vendor/liquidglass/components.js';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
