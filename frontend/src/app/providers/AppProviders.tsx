import type { PropsWithChildren } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ToastProvider } from '../../shared/components/Toast';
import { QueryClientProvider } from '@tanstack/react-query';
import { appQueryClient } from '../../services/query';


/** Application-wide providers. Mount once at the React root. */
export default function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={appQueryClient}><BrowserRouter>
      <ToastProvider>
        {children}
      </ToastProvider>
    </BrowserRouter></QueryClientProvider>
  );
}
