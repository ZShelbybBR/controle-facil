import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Tag,
  BarChart3,
  Settings,
  Wallet,
  BookOpen,
  Crown,
  Calendar,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { ThemeToggle } from './ThemeToggle';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transações', icon: ArrowLeftRight },
  { to: '/categories', label: 'Categorias', icon: Tag },
  { to: '/wallets', label: 'Cartões e Bancos', icon: Wallet },
  { to: '/reports', label: 'Relatórios', icon: BarChart3 },
  { to: '/scheduled', label: 'Agendamentos', icon: Calendar },
  { to: '/settings', label: 'Configurações', icon: Settings },
  { to: '/guide', label: 'Guia', icon: BookOpen },
  { to: '/pricing', label: 'Planos', icon: Crown },
];

interface SidebarMobileContentProps {
  onNavigate?: () => void;
}

export function SidebarMobileContent({ onNavigate }: SidebarMobileContentProps) {
  const { user, signOut, isAdmin } = useAuth();
  const items = isAdmin
    ? [...navItems, { to: '/admin', label: 'Painel Admin', icon: ShieldCheck }]
    : navItems;

  const handleClick = () => {
    onNavigate?.();
  };

  return (
    <div className="flex flex-col h-full">
      {/* User info */}
      <div className="px-4 py-5 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src={user?.avatar_url ?? undefined} />
            <AvatarFallback className="bg-indigo-100 text-indigo-700 text-sm">
              {user?.email?.charAt(0).toUpperCase() || '?'}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{user?.email}</p>
            <p className="text-xs text-muted-foreground truncate">ControleFácil</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={handleClick}
            end={item.to === '/dashboard'}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400'
                  : 'text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800'
              }`
            }
          >
            <item.icon className="h-4 w-4 flex-shrink-0" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Bottom actions */}
      <div className="px-3 py-4 border-t border-gray-200 dark:border-gray-700 space-y-2">
        <ThemeToggle />
        {/* Sign Out */}
        <button
          onClick={() => { signOut(); handleClick(); }}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-800 transition-all"
        >
          <LogOut className="h-4 w-4" />
          Sair
        </button>
      </div>
    </div>
  );
}

export const SidebarContent = SidebarMobileContent;
