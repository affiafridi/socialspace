import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import Avatar from './Avatar.jsx';
import { HomeIcon, Logo, SearchIcon, SignOutIcon, UserIcon } from './Icons.jsx';

// Signed-in layout: sidebar on desktop, top bar and tab bar on small screens.
export default function Shell() {
  const { user, signOut } = useAuth();
  const links = [
    { to: '/', label: 'Home', icon: HomeIcon, end: true },
    { to: '/search', label: 'Search', icon: SearchIcon },
    { to: `/u/${user.username}`, label: 'Profile', icon: UserIcon },
  ];

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      <aside className="sidebar">
        <Link to="/" className="wordmark">
          <Logo />
          <span>SocialSpace</span>
        </Link>

        <nav className="sidebar__nav" aria-label="Main">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={label} to={to} end={end} className="nav-link">
              <Icon size={21} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__account">
          <Link to={`/u/${user.username}`} className="account">
            <Avatar user={user} size={36} />
            <span className="account__text">
              <span className="account__name">{user.displayName}</span>
              <span className="account__handle">@{user.username}</span>
            </span>
          </Link>
          <button type="button" className="icon-button" onClick={signOut} aria-label="Sign out" title="Sign out">
            <SignOutIcon size={19} />
          </button>
        </div>
      </aside>

      <header className="topbar">
        <Link to="/" className="wordmark">
          <Logo size={24} />
          <span>SocialSpace</span>
        </Link>
        <button type="button" className="icon-button" onClick={signOut} aria-label="Sign out">
          <SignOutIcon size={20} />
        </button>
      </header>

      <main className="main" id="main">
        <Outlet />
      </main>

      <nav className="tabbar" aria-label="Main">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={label} to={to} end={end} className="tabbar__link">
            <Icon size={23} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
