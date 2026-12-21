import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import '@fontsource-variable/inter-tight';
import '@fontsource-variable/figtree';
import './index.css';
import App from './App';
import { queryClient } from './lib/data';

createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={queryClient}>
    <BrowserRouter><App /></BrowserRouter>
    <Toaster richColors position="top-center" />
  </QueryClientProvider>,
);
