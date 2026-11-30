import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { tr } from '../../i18n/tr';

/** Full-screen page that covers the site menu (like Critter Clash / Typing Race). "Leave" goes back to the library. */
export function Takeover({ children, dark }: { children: ReactNode; dark?: boolean }) {
  return createPortal(
    <div className={`takeover ${dark ? 'takeover-dark' : 'bg-background'}`}>
      {!dark && <div className="takeover-bar">
        <Link to="/library" className="inline-flex items-center gap-1 rounded-full border border-border bg-white/90 px-3 py-1.5 text-sm font-semibold text-primary shadow-sm" data-testid="takeover-leave">
          <span aria-hidden="true" className="rtl:rotate-180">‹</span> {tr('Leave')}
        </Link>
      </div>}
      {children}
    </div>,
    document.body,
  );
}
