import {
  Activity,
  Camera,
  ChevronRight,
  Clock,
  Dna,
  LayoutGrid,
  ListOrdered,
  ShieldCheck,
  User,
} from 'lucide-react';
import logoScanLeaf from '../assets/images/logo_scan_leaf_1798306315271.jpg';
import { APP_NAME } from '../lib/constants';
import { AppScreen } from '../types/health';

interface AppHeaderProps {
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  hasProfile: boolean;
  userName?: string;
}

interface NavItemConfig {
  id: AppScreen;
  label: string;
  Icon: typeof LayoutGrid;
  squircleClass: string;
  activeRowClass: string;
  activeTextClass: string;
}

const PRIMARY_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'home',
    label: 'Overview',
    Icon: LayoutGrid,
    squircleClass: 'bg-gradient-to-br from-[#3B82F6] to-[#2563EB]',
    activeRowClass: 'bg-[#EFF6FF] border border-[#BFDBFE]',
    activeTextClass: 'text-[#1D4ED8] font-semibold',
  },
  {
    id: 'scanner',
    label: 'Food Scanner',
    Icon: Camera,
    squircleClass: 'bg-gradient-to-br from-[#10B981] to-[#059669]',
    activeRowClass: 'bg-[#ECFDF5] border border-[#A7F3D0]',
    activeTextClass: 'text-[#047857] font-semibold',
  },
  {
    id: 'compare',
    label: 'Food Ranker',
    Icon: ListOrdered,
    squircleClass: 'bg-gradient-to-br from-[#FBBF24] to-[#F97316]',
    activeRowClass: 'bg-[#FFF7ED] border border-[#FED7AA]',
    activeTextClass: 'text-[#C2410C] font-semibold',
  },
  {
    id: 'genetic',
    label: 'Genetic Awareness',
    Icon: Dna,
    squircleClass: 'bg-gradient-to-br from-[#A78BFA] to-[#7C3AED]',
    activeRowClass: 'bg-[#F5F3FF] border border-[#DDD6FE]',
    activeTextClass: 'text-[#6D28D9] font-semibold',
  },
];

const DEBUG_ENABLED =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1');

const ACCOUNT_NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'history',
    label: 'Evaluation History',
    Icon: Clock,
    squircleClass: 'bg-gradient-to-br from-[#2DD4BF] to-[#0284C7]',
    activeRowClass: 'bg-[#F0FDFA] border border-[#99F6E4]',
    activeTextClass: 'text-[#0F766E] font-semibold',
  },
  {
    id: 'profile',
    label: 'Health Profile',
    Icon: User,
    squircleClass: 'bg-gradient-to-br from-[#FB7185] to-[#E11D48]',
    activeRowClass: 'bg-[#FFF1F2] border border-[#FECDD3]',
    activeTextClass: 'text-[#BE123C] font-semibold',
  },
  ...(DEBUG_ENABLED
    ? [
        {
          id: 'debug' as AppScreen,
          label: 'Diagnostics',
          Icon: Activity,
          squircleClass: 'bg-gradient-to-br from-[#818CF8] to-[#4F46E5]',
          activeRowClass: 'bg-[#EEF2FF] border border-[#C7D2FE]',
          activeTextClass: 'text-[#4338CA] font-semibold',
        },
      ]
    : []),
];

const MOBILE_NAV_ITEMS: Array<{ id: AppScreen; label: string; Icon: typeof LayoutGrid; activeColor: string }> = [
  { id: 'home', label: 'Home', Icon: LayoutGrid, activeColor: 'text-[#2563EB]' },
  { id: 'scanner', label: 'Scanner', Icon: Camera, activeColor: 'text-[#10B981]' },
  { id: 'compare', label: 'Ranker', Icon: ListOrdered, activeColor: 'text-[#F59E0B]' },
  { id: 'genetic', label: 'Genetic', Icon: Dna, activeColor: 'text-[#8B5CF6]' },
  { id: 'profile', label: 'Profile', Icon: User, activeColor: 'text-[#E11D48]' },
];

function BrandMark() {
  return (
    <img
      src={logoScanLeaf}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      className="h-9 w-9 shrink-0 rounded-[10px] object-cover shadow-[0_2px_8px_rgba(16,185,129,0.28)] ring-1 ring-black/5"
    />
  );
}

function BrandWordmark() {
  const withoutDot = APP_NAME.endsWith('.') ? APP_NAME.slice(0, -1) : APP_NAME;
  const hasDot = APP_NAME.endsWith('.');
  return (
    <span className="truncate whitespace-nowrap text-[16px] font-bold tracking-tight text-ink">
      {withoutDot}
      {hasDot && <span className="text-[#10B981]">.</span>}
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
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <BrandWordmark />
          </div>
          <span className="whitespace-nowrap shrink-0 rounded-full border border-line bg-sidebar px-3 py-1 text-xs font-medium text-ink-secondary">
            Profile setup
          </span>
        </div>
      </header>
    );
  }

  const initials = (userName?.trim() || 'G').slice(0, 1).toUpperCase();

  return (
    <>
      {/* Brand-Kit Desktop Sidebar with Squircle Icons */}
      <aside
        aria-label="Workspace navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-[236px] flex-col border-r border-line bg-[#F8FAFC] lg:flex"
      >
        <div className="flex h-16 items-center gap-2.5 px-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex min-w-0 items-center gap-2.5 text-left transition-opacity hover:opacity-90"
          >
            <BrandMark />
            <BrandWordmark />
          </button>
        </div>

        <nav aria-label="Primary" className="flex-1 space-y-6 overflow-y-auto px-3 py-3">
          <div>
            <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Workspace
            </p>
            <ul className="mt-2 space-y-1">
              {PRIMARY_NAV_ITEMS.map(({ id, label, Icon, squircleClass, activeRowClass, activeTextClass }) => {
                const isActive =
                  currentScreen === id || (currentScreen === 'evaluation' && id === 'scanner');
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-2.5 text-[13.5px] transition-colors whitespace-nowrap ${
                        isActive
                          ? `${activeRowClass} ${activeTextClass}`
                          : 'border border-transparent font-medium text-ink-secondary hover:bg-white hover:text-ink'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white shadow-xs ${squircleClass}`}
                        aria-hidden="true"
                      >
                        <Icon className="h-[15px] w-[15px]" strokeWidth={2} />
                      </span>
                      <span className="truncate">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Records
            </p>
            <ul className="mt-2 space-y-1">
              {ACCOUNT_NAV_ITEMS.map(({ id, label, Icon, squircleClass, activeRowClass, activeTextClass }) => {
                const isActive = currentScreen === id;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-2.5 text-[13.5px] transition-colors whitespace-nowrap ${
                        isActive
                          ? `${activeRowClass} ${activeTextClass}`
                          : 'border border-transparent font-medium text-ink-secondary hover:bg-white hover:text-ink'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white shadow-xs ${squircleClass}`}
                        aria-hidden="true"
                      >
                        <Icon className="h-[15px] w-[15px]" strokeWidth={2} />
                      </span>
                      <span className="truncate">{label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        <div className="p-3">
          <div className="flex items-start gap-2 rounded-xl border border-[#D1FAE5] bg-[#ECFDF5] px-3 py-2.5 text-xs text-[#065F46]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" aria-hidden="true" />
            <p className="leading-snug">
              Stored locally in this browser · No account required
            </p>
          </div>
        </div>
      </aside>

      {/* Pure White Top Bar */}
      <header className="sticky top-0 z-20 border-b border-line bg-white lg:pl-[236px]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex items-center gap-2 lg:hidden"
            >
              <BrandMark />
              <BrandWordmark />
            </button>

            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-[13.5px] lg:flex">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="font-medium text-ink-muted transition-colors hover:text-ink whitespace-nowrap"
              >
                {APP_NAME}
              </button>
              <ChevronRight className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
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
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#A78BFA] via-[#F472B6] to-[#38BDF8] text-xs font-bold text-white shadow-xs transition-transform hover:scale-105 lg:inline-flex"
            >
              {initials}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#3B82F6] px-4 text-[13px] font-semibold text-white shadow-[0_2px_8px_rgba(37,99,235,0.28)] transition-all hover:from-[#1D4ED8] hover:to-[#2563EB] whitespace-nowrap shrink-0"
            >
              <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Scan Food</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-line bg-white lg:hidden pb-safe"
      >
        <div className="mx-auto grid h-[58px] max-w-lg grid-cols-5 items-center px-1">
          {MOBILE_NAV_ITEMS.map(({ id, label, Icon, activeColor }) => {
            const isActive =
              currentScreen === id || (currentScreen === 'evaluation' && id === 'scanner');
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg transition-colors ${
                  isActive ? activeColor : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" strokeWidth={isActive ? 2.2 : 1.75} aria-hidden="true" />
                <span className={`whitespace-nowrap text-[11px] ${isActive ? 'font-semibold' : 'font-medium'}`}>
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
