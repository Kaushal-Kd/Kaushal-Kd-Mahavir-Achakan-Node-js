import { MODULES } from '@wrs/shared/constants';
import clsx from 'clsx';
import { CalendarCheck, LayoutDashboard, PackageCheck, Truck, Undo2 } from 'lucide-react';
import { NavLink } from 'react-router-dom';

import { canViewMenu } from '../../lib/routePermissions.js';
import { useAuthStore } from '../../stores/authStore.js';

/** The screens shop staff open all day. Everything else stays in the side menu. */
const TABS = [
  {
    to: '/dashboard',
    label: 'Home',
    icon: LayoutDashboard,
    menu: 'menu.dashboard',
    module: MODULES.DASHBOARD,
  },
  {
    to: '/booking',
    label: 'Bookings',
    icon: CalendarCheck,
    menu: 'menu.bookings',
    module: MODULES.BOOKING,
  },
  {
    to: '/item-to-collect',
    label: 'Collect',
    icon: PackageCheck,
    menu: 'menu.item_to_collect',
    module: MODULES.DELIVERY,
  },
  {
    to: '/delivery',
    label: 'Delivery',
    icon: Truck,
    menu: 'menu.delivery',
    module: MODULES.DELIVERY,
  },
  { to: '/return', label: 'Return', icon: Undo2, menu: 'menu.return', module: MODULES.RETURN },
];

const PhoneTabBar = () => {
  const user = useAuthStore((s) => s.user);
  const tabs = TABS.filter((tab) => canViewMenu(user, tab.menu, tab.module));
  if (tabs.length < 2) return null;

  return (
    <nav
      aria-label="Main screens"
      className="hidden shrink-0 border-t border-gray-200 bg-surface pb-[env(safe-area-inset-bottom,0px)] phone:flex phone-wide:hidden"
    >
      {tabs.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            clsx(
              'flex min-w-0 flex-1 flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] font-semibold',
              isActive ? 'text-brand' : 'text-gray-500'
            )
          }
        >
          <Icon size={20} aria-hidden />
          <span className="truncate">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
};

export default PhoneTabBar;
