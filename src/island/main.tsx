import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';
import '@fontsource/roboto-mono/400.css';
import './island.css';
import { ErrorBoundary } from '../shared/components/ErrorBoundary';
import { IslandEditor } from './IslandEditor';

// Isla del editor para la app nativa (ADR 024): solo el editor de apuntes, sin el resto de la app
const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <ErrorBoundary>
        <IslandEditor />
      </ErrorBoundary>
    </StrictMode>,
  );
}
