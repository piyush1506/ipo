'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Bank, ChartLineUp, Clock, Flame } from '@phosphor-icons/react';

function MobileBottomNavContent() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentTabParam = (searchParams.get('tab') || 'OPEN').toUpperCase();
  const isHome = pathname === '/';

  const handleHomeTab = (tabId) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pkc-tab-change', { detail: tabId }));
    }
    if (isHome) {
      router.replace(`/?tab=${tabId}`, { scroll: false });
      const el = document.getElementById('ipo-listings') || document.getElementById('tab-container');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      router.push(`/?tab=${tabId}`);
    }
  };

  const items = [
    {
      id: 'OPEN',
      label: 'Live IPOs',
      Icon: Flame,
      isActive: isHome && currentTabParam === 'OPEN',
      onClick: () => handleHomeTab('OPEN'),
    },
    {
      id: 'UPCOMING',
      label: 'Upcoming',
      Icon: Clock,
      isActive: isHome && currentTabParam === 'UPCOMING',
      onClick: () => handleHomeTab('UPCOMING'),
    },
    {
      id: 'CLOSED',
      label: 'Listed',
      Icon: ChartLineUp,
      isActive: isHome && currentTabParam === 'CLOSED',
      onClick: () => handleHomeTab('CLOSED'),
    },
    {
      id: 'ALLOTMENT',
      label: 'Allotment',
      href: '/allotment-status',
      Icon: Bank,
      isActive: pathname === '/allotment-status',
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-[120] bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-6px_24px_rgba(15,23,42,0.08)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid grid-cols-4 h-[62px] max-w-md mx-auto px-1">
        {items.map((item) => {
          const { Icon, isActive } = item;
          const content = (
            <div className="flex flex-col items-center justify-center gap-0.5 w-full h-full relative">
              {isActive && (
                <span
                  className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-b-full bg-red-600"
                  aria-hidden="true"
                />
              )}
              <span
                className={`inline-flex items-center justify-center w-9 h-7 rounded-full transition-colors ${
                  isActive ? 'bg-red-50 text-red-600' : 'text-slate-500'
                }`}
              >
                <Icon size={19} weight={isActive ? 'fill' : 'bold'} aria-hidden="true" />
              </span>
              <span
                className={`text-[10px] leading-none tracking-tight ${
                  isActive ? 'font-bold text-red-600' : 'font-semibold text-slate-500'
                }`}
              >
                {item.label}
              </span>
            </div>
          );

          if (item.href) {
            return (
              <Link
                key={item.id}
                href={item.href}
                className="flex items-center justify-center no-underline active:scale-95 transition-transform"
              >
                {content}
              </Link>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="flex items-center justify-center bg-transparent border-none p-0 cursor-pointer active:scale-95 transition-transform"
            >
              {content}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default function MobileBottomNav() {
  return (
    <Suspense fallback={null}>
      <MobileBottomNavContent />
    </Suspense>
  );
}
