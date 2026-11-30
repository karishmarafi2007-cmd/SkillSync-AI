import { BookOpenCheck, ClipboardList, Grid2X2, House, UserRound } from 'lucide-react';
import { NavLink } from 'react-router-dom';

const items = [
  { label: 'Home', path: '/home', icon: House },
  { label: 'Categories', path: '/categories', icon: Grid2X2 },
  { label: 'Tests', path: '/assessment', icon: ClipboardList },
  { label: 'Learning', path: '/learning', icon: BookOpenCheck },
  { label: 'Profile', path: '/profile', icon: UserRound },
];

const MobileBottomNavigation = () => (
  <nav className="mobile-bottom-nav" aria-label="Main navigation">
    {items.map(({ label, path, icon: Icon }) => (
      <NavLink
        key={path}
        to={path}
        aria-label={label}
        className={({ isActive }) => `mobile-bottom-nav-item${isActive ? ' active' : ''}`}
      >
        <Icon size={20} aria-hidden="true" />
        <span>{label}</span>
      </NavLink>
    ))}
  </nav>
);

export default MobileBottomNavigation;
