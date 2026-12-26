import {
  Activity,
  Camera,
  Clock,
  Dna,
  LayoutDashboard,
  ListOrdered,
  ShieldCheck,
  User,
} from 'lucide-react';
import { APP_NAME } from '../lib/constants';
import { AppScreen } from '../types/health';

interface AppHeaderProps {
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  hasProfile: boolean;
  userName?: string;
}

const PRIMARY_NAV_ITEMS: Array<{ id: AppScreen; label: string; Icon: typeof LayoutDashboard }> = [
  { id: 'home', label: 'Overview', Icon: LayoutDashboard },
  { id: 'scanner', label: 'Food Scanner', Icon: Camera },
  { id: 'compare', label: 'Food Ranker', Icon: ListOrdered },
  { id: 'genetic', label: 'Genetic Awareness', Icon: Dna },
];

const ACCOUNT_NAV_ITEMS: Array<{ id: AppScreen; label: string; Icon: typeof LayoutDashboard }> = [
  { id: 'history', label: 'Evaluation History', Icon: Clock },
  { id: 'profile', label: 'Health Profile', Icon: User },
  { id: 'debug', label: 'Diagnostics', Icon: Activity },
];

const MOBILE_NAV_ITEMS: Array<{ id: AppScreen; label: string; Icon: typeof LayoutDashboard }> = [
  { id: 'home', label: 'Home', Icon: LayoutDashboard },
  { id: 'scanner', label: 'Scanner', Icon: Camera },
  { id: 'compare', label: 'Ranker', Icon: ListOrdered },
  { id: 'genetic', label: 'Genetic', Icon: Dna },
  { id: 'profile', label: 'Profile', Icon: User },
];

function BrandMark() {
  return (
    <span
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent text-white"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 12h3.5l2.5-5.5 4 11 2.5-5.5H20" />
      </svg>
    </span>
  );
}

function getScreenTitle(screen: AppScreen): string {
  switch (screen) {
    case 'home':
      return 'Overview';
    case 'scanner':
      return 'Food Scanner';
    case 'compare':
      return 'Food Ranker';
    case 'genetic':
      return 'Genetic Awareness';
    case 'history':
      return 'Evaluation History';
    case 'profile':
      return 'Health Profile';
    case 'debug':
      return 'Diagnostics';
    case 'evaluation':
      return 'Evaluation Report';
    default:
      return APP_NAME;
  }
}

export function AppHeader({ currentScreen, onNavigate, hasProfile, userName }: AppHeaderProps) {
  if (!hasProfile) {
    return (
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <span className="whitespace-nowrap shrink-0 text-[15px] font-semibold tracking-tight text-ink">
              {APP_NAME}
            </span>
          </div>
          <span className="whitespace-nowrap shrink-0 text-xs font-medium text-ink-muted">
            Profile setup
          </span>
        </div>
      </header>
    );
  }

  const initials = (userName?.trim() || 'G').slice(0, 1).toUpperCase();

  return (
    <>
      {/* Enterprise Desktop Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-[236px] flex-col border-r border-line bg-surface lg:flex"
      >
        <div className="flex h-14 items-center gap-2.5 border-b border-line px-5">
          <BrandMark />
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="truncate whitespace-nowrap text-left text-[15px] font-semibold tracking-tight text-ink transition-colors hover:text-accent"
          >
            {APP_NAME}
          </button>
        </div>

        <nav aria-label="Primary" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          <div>
            <p className="px-2.5 text-[11px] font-semibold tracking-wide text-ink-muted">
              Workspace
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {PRIMARY_NAV_ITEMS.map(({ id, label, Icon }) => {
                const isActive =
                  currentScreen === id || (currentScreen === 'evaluation' && id === 'scanner');
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-accent-soft font-semibold text-accent'
                          : 'font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${isActive ? 'text-accent' : 'text-ink-muted'}`}
                        strokeWidth={isActive ? 2.1 : 1.75}
                        aria-hidden="true"
                      />
                      <span className="truncate">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p className="px-2.5 text-[11px] font-semibold tracking-wide text-ink-muted">
              Records
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {ACCOUNT_NAV_ITEMS.map(({ id, label, Icon }) => {
                const isActive = currentScreen === id;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[38px] w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-accent-soft font-semibold text-accent'
                          : 'font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${isActive ? 'text-accent' : 'text-ink-muted'}`}
                        strokeWidth={isActive ? 2.1 : 1.75}
                        aria-hidden="true"
                      />
                      <span className="truncate">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        <div className="border-t border-line px-4 py-3.5">
          <div className="flex items-start gap-2 text-xs text-ink-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <p className="leading-snug">
              Stored locally in this browser. No account or cloud sync required.
            </p>
          </div>
        </div>
      </aside>

      {/* Clean Single-Row Enterprise Top Bar */}
      <header className="sticky top-0 z-20 border-b border-line bg-surface lg:pl-[236px]">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <span className="lg:hidden">
              <BrandMark />
            </span>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="truncate whitespace-nowrap text-left text-[15px] font-semibold tracking-tight text-ink lg:hidden"
            >
              {APP_NAME}
            </button>

            <nav aria-label="Breadcrumb" className="hidden items-center gap-2 text-[13px] lg:flex">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="font-medium text-ink-muted transition-colors hover:text-ink whitespace-nowrap"
              >
                {APP_NAME}
              </button>
              <span className="text-line-strong" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-ink whitespace-nowrap">
                {getScreenTitle(currentScreen)}
              </span>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              aria-label="Open health profile"
              className="hidden h-8 w-8 items-center justify-center rounded-md border border-line bg-surface-subtle text-xs font-semibold text-ink transition-colors hover:border-line-strong lg:inline-flex"
            >
              {initials}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
            >
              <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Scan Food</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-line bg-surface lg:hidden pb-safe"
      >
        <div className="mx-auto grid h-[56px] max-w-lg grid-cols-5 items-center px-1">
          {MOBILE_NAV_ITEMS.map(({ id, label, Icon }) => {
            const isActive =
              currentScreen === id || (currentScreen === 'evaluation' && id === 'scanner');
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg transition-colors ${
                  isActive ? 'text-accent' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.1 : 1.75} aria-hidden="true" />
                <span className="whitespace-nowrap text-[11px] font-medium">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
