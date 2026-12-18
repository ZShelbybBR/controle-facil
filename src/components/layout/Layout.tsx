import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { InstallBanner } from '@/components/InstallBanner';

export function Layout() {
  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background">
        {/* Desktop Sidebar */}
        <Sidebar />

        {/* Mobile Header */}
        <Header />

        {/* Main content */}
        <main className="md:ml-64 p-4 md:p-6 lg:p-8 min-h-screen">
          <div className="max-w-7xl mx-auto">
            <Suspense
              fallback={
                <div className="flex justify-center py-24">
                  <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </div>
        </main>

        {/* PWA Install Banner (mobile only) */}
        <InstallBanner />
      </div>
    </TooltipProvider>
  );
}
