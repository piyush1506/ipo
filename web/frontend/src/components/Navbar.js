'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { MagnifyingGlass, List, X } from '@phosphor-icons/react';
import BrandLogo from './BrandLogo';

export default function Navbar({ searchQuery, onSearchChange, onSelectTab, activeTab }) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const handleNavClick = (tabId) => {
    setMobileMenuOpen(false);

    if (tabId === 'ALLOTMENT') {
      router.push('/allotment-status');
      return;
    }

    if (tabId === 'GUIDE') {
      router.push('/ipo-guide');
      return;
    }

    if (tabId === 'BLOG') {
      router.push('/blog');
      return;
    }

    if (tabId === 'ABOUT') {
      router.push('/about');
      return;
    }

    if (tabId === 'CONTACT') {
      router.push('/contact');
      return;
    }

    if (pathname === '/' && onSelectTab) {
      onSelectTab(tabId);
      if (typeof window !== 'undefined') {
        const el = document.getElementById('ipo-listings') || document.getElementById('tab-container');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }
    } else {
      router.push(`/?tab=${tabId}#ipo-listings`);
    }
  };

  // Items with `href` render as <a> tags (crawlable by Google). Tab-only items render as <button>.
  const navLinks = [
    { id: 'OPEN', label: 'Open IPOs', hasPulse: true },
    { id: 'UPCOMING', label: 'Upcoming', hasPulse: false },
    { id: 'CLOSED', label: 'Recently Listed', hasPulse: false },
    { id: 'SME', label: 'SME Platform', hasPulse: false },
    { id: 'ALLOTMENT', label: 'Allotment Status', hasPulse: false, href: '/allotment-status' },
    { id: 'GUIDE', label: 'IPO Guide', hasPulse: false, href: '/ipo-guide' },
    { id: 'BLOG', label: 'Blog', hasPulse: false, href: '/blog' },
  ];

  return (
    <header className="sticky top-0 z-[100] bg-white/95 border-b border-slate-200/90 shadow-xs backdrop-blur-md">
      <div className="h-[3px] w-full bg-gradient-to-r from-[#00b386] via-[#079b7a] to-[#75d7b5]" />
      <div className="max-w-[1240px] mx-auto px-4 md:px-5 h-[56px] md:h-[62px] flex items-center justify-between gap-4 md:gap-6">
        {/* Brand Logo */}
        <Link
          href="/"
          onClick={(e) => {
            if (pathname === '/' && onSelectTab) {
              e.preventDefault();
              onSelectTab('OPEN');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          className="flex items-center gap-2 no-underline group shrink-0"
        >
          <BrandLogo size="md" className="transition-opacity group-hover:opacity-85" />
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
            IPO LIVE
          </span>
        </Link>

        {/* Global Search Bar */}
        <div className="hidden lg:flex flex-1 max-w-[340px] relative items-center">
          <div className="absolute left-3.5 flex items-center pointer-events-none text-slate-400">
            <MagnifyingGlass size={15} weight="bold" aria-hidden="true" />
          </div>
          <input
            type="text"
            value={searchQuery || ''}
            onChange={(e) => {
              if (pathname !== '/' && e.target.value) {
                router.push(`/?search=${encodeURIComponent(e.target.value)}#ipo-listings`);
              } else if (onSearchChange) {
                onSearchChange(e.target.value);
              }
            }}
            placeholder="Search IPOs, companies..."
            className="w-full h-9 pl-9.5 pr-4 rounded-lg border border-slate-200 bg-slate-50/80 text-xs text-slate-800 placeholder:text-slate-400 font-normal outline-none transition-all focus:border-slate-500 focus:bg-white focus:ring-2 focus:ring-slate-500/15"
          />
        </div>

        {/* Desktop Navigation Links — pages use <Link> for crawlability, tabs use <button> */}
        <nav className="hidden md:flex items-center gap-4 lg:gap-5">
          {navLinks.map((item) => {
            const isActive =
              (item.id === 'ALLOTMENT' && pathname === '/allotment-status') ||
              (item.id === 'BLOG' && pathname.startsWith('/blog')) ||
              (item.id === 'GUIDE' && pathname === '/ipo-guide') ||
              (pathname === '/' && activeTab === item.id);

            const className = `text-xs font-semibold flex items-center gap-1.5 py-1 transition-colors cursor-pointer bg-transparent border-none ${
              isActive ? 'font-bold text-emerald-700 border-b-2 border-emerald-600' : 'text-slate-600 hover:text-emerald-700'
            }`;

            // Render crawlable <a> for pages, <button> for tab switches
            if (item.href) {
              return (
                <Link key={item.id} href={item.href} className={className}>
                  {item.hasPulse && <span className="pulse-live"></span>}
                  {item.label}
                </Link>
              );
            }

            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={className}
              >
                {item.hasPulse && <span className="pulse-live"></span>}
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Live Indicator & Mobile App Actions */}
        <div className="flex items-center gap-2 md:gap-3">
          <Link
            href="/about"
            className="hidden xl:inline-block text-xs font-medium text-slate-600 hover:text-emerald-700 transition-colors"
          >
            About
          </Link>
          <Link
            href="/contact"
            className="hidden xl:inline-block text-xs font-medium text-slate-600 hover:text-emerald-700 transition-colors"
          >
            Contact
          </Link>

          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-700 font-semibold">
            <span className="pulse-red"></span>
            <span>Live Stream</span>
          </div>

          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => {
              setMobileSearchOpen((prev) => !prev);
              setMobileMenuOpen(false);
            }}
            className={`lg:hidden p-2 rounded-xl border transition-colors ${
              mobileSearchOpen
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
            aria-label="Toggle IPO search"
          >
            <MagnifyingGlass size={18} weight="bold" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(!mobileMenuOpen);
              setMobileSearchOpen(false);
            }}
            className="md:hidden p-2 text-slate-700 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? (
              <X size={18} weight="bold" aria-hidden="true" />
            ) : (
              <List size={18} weight="bold" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Inline App Search Bar */}
      {mobileSearchOpen && (
        <div className="lg:hidden bg-white border-t border-slate-100 px-4 py-2.5">
          <div className="relative flex items-center">
            <div className="absolute left-3.5 flex items-center pointer-events-none text-slate-400">
              <MagnifyingGlass size={15} weight="bold" aria-hidden="true" />
            </div>
            <input
              type="text"
              autoFocus
              value={searchQuery || ''}
              onChange={(e) => {
                if (pathname !== '/' && e.target.value) {
                  router.push(`/?search=${encodeURIComponent(e.target.value)}#ipo-listings`);
                } else if (onSearchChange) {
                  onSearchChange(e.target.value);
                }
              }}
              placeholder="Search IPOs, companies, symbols..."
              className="w-full h-9 pl-9 pr-9 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-red-500 focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange && onSearchChange('')}
                className="absolute right-2.5 text-slate-400 hover:text-emerald-700 p-1"
                aria-label="Clear search"
              >
                <X size={14} weight="bold" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-slate-200 px-4 py-4 flex flex-col gap-2.5 shadow-lg">
          {navLinks.map((item) => {
            const mobileClass = `text-xs text-left py-2 px-2.5 rounded-lg flex items-center gap-2 cursor-pointer bg-transparent border-none ${
              (pathname === '/' && activeTab === item.id) ||
              (item.id === 'GUIDE' && pathname === '/ipo-guide') ||
              (item.id === 'BLOG' && pathname.startsWith('/blog'))
                ? 'font-bold text-emerald-700 bg-emerald-50'
                : 'font-medium text-slate-700 hover:bg-slate-50'
            }`;

            if (item.href) {
              return (
                <Link key={item.id} href={item.href} onClick={() => setMobileMenuOpen(false)} className={mobileClass}>
                  {item.hasPulse && <span className="pulse-live"></span>}
                  {item.label}
                </Link>
              );
            }

            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={mobileClass}
              >
                {item.hasPulse && <span className="pulse-live"></span>}
                {item.label}
              </button>
            );
          })}

          <div className="pt-2 mt-2 border-t border-slate-100 flex flex-col gap-2 text-xs">
            <Link href="/about" onClick={() => setMobileMenuOpen(false)} className="text-slate-600 hover:text-slate-900 py-1">
              About Us
            </Link>
            <Link href="/contact" onClick={() => setMobileMenuOpen(false)} className="text-slate-600 hover:text-slate-900 py-1">
              Contact Support
            </Link>
            <Link href="/privacy-policy" onClick={() => setMobileMenuOpen(false)} className="text-slate-600 hover:text-slate-900 py-1">
              Privacy Policy
            </Link>
            <Link href="/disclaimer" onClick={() => setMobileMenuOpen(false)} className="text-slate-600 hover:text-slate-900 py-1">
              Financial Disclaimer
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
