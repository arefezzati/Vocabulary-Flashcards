import { ReactNode } from 'react';
import { BottomNavigation } from './BottomNavigation';

interface MainLayoutProps {
  children: ReactNode;
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: ReactNode;
}

export function MainLayout({ children, title, rightAction }: MainLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-dark-950 pb-20 transition-colors">
      {/* Header */}
      {title && (
        <header className="sticky top-0 z-40 bg-white/95 dark:bg-dark-950/95 backdrop-blur-lg border-b border-gray-200 dark:border-dark-800 transition-colors">
          <div className="flex items-center justify-between h-14 px-4 max-w-lg mx-auto">
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white transition-colors">{title}</h1>
            {rightAction && <div>{rightAction}</div>}
          </div>
        </header>
      )}

      {/* Content */}
      <main className="max-w-lg mx-auto">
        {children}
      </main>

      {/* Bottom Navigation */}
      <BottomNavigation />
    </div>
  );
}
