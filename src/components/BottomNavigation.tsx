import { NavLink } from 'react-router-dom';
import { Plus, GraduationCap, Layers, BarChart3, Settings } from 'lucide-react';

const navItems = [
  { to: '/add', icon: Plus, label: 'Ekle' },
  { to: '/learn', icon: GraduationCap, label: 'Öğren' },
  { to: '/sets', icon: Layers, label: 'Setler' },
  { to: '/results', icon: BarChart3, label: 'Sonuçlar' },
  { to: '/settings', icon: Settings, label: 'Ayarlar' },
];

export function BottomNavigation() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white/95 dark:bg-dark-900/95 backdrop-blur-lg border-t border-gray-200 dark:border-dark-800 z-50 safe-area-bottom transition-colors">
      <div className="flex items-center justify-around h-16 max-w-lg mx-auto px-2">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center flex-1 h-full transition-all duration-200 ${
                isActive
                  ? 'text-primary-500 dark:text-primary-400'
                  : 'text-gray-400 dark:text-dark-500 hover:text-gray-600 dark:hover:text-dark-300'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className={`p-1.5 rounded-xl transition-all duration-200 ${
                    isActive ? 'bg-primary-500/20' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 2} />
                </div>
                <span className="text-[10px] font-medium mt-0.5">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
