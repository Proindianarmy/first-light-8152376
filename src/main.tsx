import { createRoot } from 'react-dom/client';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource-variable/inter';
import './index.css';
import Experience from './site/Experience';
import { lazy, Suspense } from 'react';
const Preview = import.meta.env.DEV ? lazy(() => import('./preview/Preview')) : null; // development tool, excluded from production builds
const dev = import.meta.env.DEV && new URLSearchParams(location.search).has('lab');
createRoot(document.getElementById('root')!).render(dev && Preview ? <Suspense fallback={null}><Preview /></Suspense> : <Experience />);
