import type { Session } from '@sweety/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ChartNoAxesCombined,
  ClipboardList,
  LayoutGrid,
  LogOut,
} from 'lucide-react';
import { useState } from 'react';
import { Navigate, NavLink, Outlet, useOutletContext } from 'react-router-dom';
import { Brand } from '@/components/brand';
import { ErrorState, LoadingScreen } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { api, messageFor } from '@/lib/api';
import {
  queryClient,
  sessionKey,
  sessionQuery,
  updateSession,
} from '@/lib/queries';
import { cn } from '@/lib/utils';

const links = [
  { to: '/', label: 'Dashboard', Icon: LayoutGrid },
  { to: '/readings', label: 'Readings', Icon: ClipboardList },
  { to: '/reports', label: 'Reports', Icon: ChartNoAxesCombined },
];

function Navigation({ mobile }: { mobile?: boolean }) {
  return (
    <nav
      aria-label={mobile ? 'Mobile navigation' : 'Main navigation'}
      className={mobile ? 'grid grid-cols-3 gap-1' : 'space-y-1'}
    >
      {links.map(({ to, label, Icon }) => (
        <NavLink
          end
          key={to}
          to={to}
          className={({ isActive }) =>
            cn(
              'flex min-h-10 items-center gap-2.5 rounded-md px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground',
              mobile &&
                'min-h-12 flex-col justify-center gap-1 px-1 py-1.5 text-xs',
              isActive &&
                'bg-accent text-primary hover:bg-accent hover:text-primary',
            )
          }
        >
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

type AppContext = Session & {
  selectedDate: string;
  selectDate: (date: string) => void;
};

function Shell({ session }: { session: Session }) {
  const [selectedDate, selectDate] = useState(session.today);
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: sessionKey });
      updateSession(null);
    },
  });
  const initials = session.user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((name) => Array.from(name)[0])
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[184px_minmax(0,1fr)] lg:grid-cols-[208px_minmax(0,1fr)]">
      <a
        href="#main-content"
        className="sr-only z-50 focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:rounded focus:bg-card focus:p-3"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-card px-4 pb-5 md:flex lg:px-5">
        <div className="flex h-[76px] items-center px-2">
          <Brand />
        </div>
        <div className="mt-2 flex-1">
          <Navigation />
        </div>
        <div className="border-t border-border pt-4">
          <div className="flex items-center gap-3 px-1">
            <div
              className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
              aria-hidden="true"
            >
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div
                className="truncate text-sm font-semibold"
                title={session.user.name}
              >
                {session.user.name}
              </div>
              <div
                className="truncate text-xs text-muted-foreground"
                title={session.user.email}
              >
                {session.user.email}
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            className="mt-3 w-full justify-start text-muted-foreground"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <LogOut /> {logout.isPending ? 'Logging out…' : 'Log out'}
          </Button>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-14 items-center justify-between gap-4 border-b border-border bg-card px-4 sm:px-7 md:hidden">
          <Brand />
          <Button
            variant="ghost"
            className="px-2 text-muted-foreground"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <LogOut /> {logout.isPending ? 'Logging out…' : 'Log out'}
          </Button>
        </header>
        <main
          id="main-content"
          className="mx-auto w-full max-w-[1360px] px-4 pt-6 pb-24 sm:px-7 md:pt-9 md:pb-10 lg:px-10 xl:px-12 xl:pt-10"
          tabIndex={-1}
        >
          {logout.isError && (
            <div className="mb-5">
              <ErrorState
                message={messageFor(logout.error)}
                onRetry={() => logout.mutate()}
              />
            </div>
          )}
          <Outlet
            context={
              { ...session, selectedDate, selectDate } satisfies AppContext
            }
          />
        </main>
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card px-3 pt-1 pb-[max(env(safe-area-inset-bottom),0.25rem)] md:hidden">
          <Navigation mobile />
        </div>
      </div>
    </div>
  );
}

export function AppLayout() {
  const session = useQuery(sessionQuery);
  if (session.isPending) return <LoadingScreen />;
  if (session.data)
    return <Shell key={session.data.user.id} session={session.data} />;
  if (session.isError)
    return (
      <main className="mx-auto max-w-md p-5 pt-20">
        <ErrorState
          message={messageFor(session.error)}
          onRetry={() => void session.refetch()}
        />
      </main>
    );
  return <Navigate to="/login" replace />;
}

export const useSession = () => useOutletContext<AppContext>();
