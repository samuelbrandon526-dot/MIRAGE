import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { Search } from 'lucide-react';
import { SPACES } from '@/components/navigation/nav';
import { cx } from '@/components/common/ui';
import { Logo } from '@/components/common/Logo';

const bottom = SPACES.slice(0, 5);
const top = SPACES.slice(5);

export function AppShell() {
  const { pathname } = useLocation();
  const focus = pathname.startsWith('/plus/focus');
  return (
    <div className="min-h-full lg:flex">
      {/* Barre latérale (ordinateur) */}
      {!focus && (
        <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-line bg-surface sticky top-0 h-screen p-4">
          <Link to="/" className="flex items-center gap-3 mb-6 px-1"><Logo size={32} /><span className="font-extrabold tracking-[.18em] text-lg">MIRAGE</span></Link>
          <nav className="flex flex-col gap-1" aria-label="Navigation principale">
            {SPACES.map((s) => (
              <NavLink key={s.to} to={s.to} end={s.end} className={({ isActive }) => cx('flex items-center gap-3 px-3 h-11 rounded-geo text-sm font-semibold transition', isActive ? 'bg-brand-soft text-brand' : 'text-mute hover:bg-surface2 hover:text-ink')}>
                <s.icon size={20} />{s.label}
              </NavLink>
            ))}
            <NavLink to="/recherche" className={({ isActive }) => cx('flex items-center gap-3 px-3 h-11 rounded-geo text-sm font-semibold mt-2 transition', isActive ? 'bg-brand-soft text-brand' : 'text-mute hover:bg-surface2 hover:text-ink')}>
              <Search size={20} />Recherche
            </NavLink>
          </nav>
          <div className="mt-auto text-xs text-mute px-1">© Brandon Samuel — MIRAGE</div>
        </aside>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        {!focus && (
          <header className="lg:hidden sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-line pt-safe">
            <div className="flex items-center justify-between h-14 px-4">
              <Link to="/" className="flex items-center gap-2"><Logo size={26} /><span className="font-extrabold tracking-[.16em]">MIRAGE</span></Link>
              <div className="flex items-center">
                <HeaderLink to="/recherche" label="Recherche"><Search size={22} /></HeaderLink>
                {top.map((s) => <HeaderLink key={s.to} to={s.to} label={s.label}><s.icon size={22} /></HeaderLink>)}
              </div>
            </div>
          </header>
        )}
        <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-5 pb-28 lg:pb-10 animate-rise" key={pathname.split('/')[1]}>
          <Outlet />
        </main>
        {!focus && <Footer />}
      </div>

      {/* Barre du bas (mobile) */}
      {!focus && (
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-line pb-safe" aria-label="Navigation principale">
          <ul className="grid grid-cols-5">
            {bottom.map((s) => (
              <li key={s.to}>
                <NavLink to={s.to} end={s.end} className={({ isActive }) => cx('flex flex-col items-center justify-center gap-0.5 h-16 text-[11px] font-semibold transition relative', isActive ? 'text-brand' : 'text-mute')}>
                  {({ isActive }) => (<>{isActive && <span className="absolute top-0 w-8 h-[3px] bg-brand" />}<s.icon size={22} />{s.label}</>)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}

function HeaderLink({ to, label, children }: { to: string; label: string; children: React.ReactNode }) {
  return (
    <NavLink to={to} aria-label={label} title={label} className={({ isActive }) => cx('w-11 h-11 flex items-center justify-center rounded-geo', isActive ? 'text-brand bg-brand-soft' : 'text-mute')}>
      {children}
    </NavLink>
  );
}

function Footer() {
  return (
    <footer className="hidden lg:block text-center text-xs text-mute py-4 border-t border-line">
      <Link to="/apropos" className="hover:text-ink">© Brandon Samuel — MIRAGE</Link>
    </footer>
  );
}
