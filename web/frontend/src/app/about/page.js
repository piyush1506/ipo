import Link from 'next/link';
import {
  Books,
  Calculator,
  ChartBar,
  Lightning,
  MagnifyingGlass,
  ShieldCheck,
  Sparkle,
} from '@phosphor-icons/react/dist/ssr';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';

export const metadata = {
  title: 'About Us | pkctechs IPO Intelligence Platform',
  description: 'Learn about pkctechs, our mission to simplify Indian IPO tracking, real-time data streaming architecture, editorial standards, and our team.',
  alternates: {
    canonical: 'https://pkctechs.in/about',
  },
  openGraph: {
    title: 'About Us | pkctechs IPO Intelligence Platform',
    description: 'Learn about pkctechs, our mission to simplify Indian IPO tracking, real-time data streaming architecture, and editorial standards.',
    url: 'https://pkctechs.in/about',
    type: 'website',
  },
};

const breadcrumbSchema = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  'itemListElement': [
    { '@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://pkctechs.in' },
    { '@type': 'ListItem', 'position': 2, 'name': 'About Us', 'item': 'https://pkctechs.in/about' },
  ],
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }} />
      <Navbar />


      <main className="max-w-[900px] mx-auto px-5 sm:px-6 py-10 w-full">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs text-slate-500 mb-6 font-normal">
          <Link href="/" className="hover:text-slate-800 transition-colors">Home</Link>
          <span>/</span>
          <span className="text-slate-800 font-medium">About Us</span>
        </nav>

        {/* Header Hero */}
        <div className="bg-gradient-to-br from-white via-rose-50/40 to-blue-50/50 rounded-2xl border border-slate-200 p-6 sm:p-10 shadow-xs mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-xs font-bold text-red-600 mb-4">
            <Sparkle size={14} weight="fill" className="text-red-600" aria-hidden="true" />
            <span>About Our Platform</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-3">
            Democratizing Indian <span className="text-red-600">IPO Intelligence</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed max-w-2xl">
            pkctechs is an independent Indian primary market intelligence and allotment status portal. We empower everyday retail investors with institutional-grade data, real-time subscription streaming, and instant registrar verification tools.
          </p>
        </div>

        {/* Core Pillars */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-8">
          <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-red-500 p-6 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mb-4">
              <Lightning size={20} weight="bold" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-red-600 mb-1.5">Real-Time Data Feed</h3>
            <p className="text-xs text-slate-500 leading-relaxed font-normal">
              Direct primary market data streaming with live subscription numbers, QIB/NII/Retail breakdown, and instant updates.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-blue-600 p-6 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
              <MagnifyingGlass size={20} weight="bold" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-blue-700 mb-1.5">Direct Allotment Hub</h3>
            <p className="text-xs text-slate-500 leading-relaxed font-normal">
              Instant routing to official registrars (Link Intime, KFintech, Bigshare) without saving your sensitive personal identifiers.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-500 p-6 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <ShieldCheck size={20} weight="bold" aria-hidden="true" />
            </div>
            <h3 className="text-sm font-bold text-emerald-700 mb-1.5">Unbiased Transparency</h3>
            <p className="text-xs text-slate-500 leading-relaxed font-normal">
              100% independent and educational. No paid stock recommendations, no hidden fees, and full regulatory transparency.
            </p>
          </div>
        </div>

        {/* Content Body */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 shadow-2xs space-y-8 text-slate-700 text-sm leading-relaxed">
          {/* Section 1 */}
          <section>
            <h2 className="text-lg font-bold text-slate-900 mb-3">Our Mission</h2>
            <p className="mb-3">
              The Indian stock market has seen an unprecedented surge in retail participation in Initial Public Offerings (IPOs) across both Mainboard (BSE/NSE) and SME platforms (BSE SME & NSE Emerge). However, retail investors often face scattered data across dozens of registrar portals, complex DRHP filings, outdated subscription multiples, and confusing allotment verification processes.
            </p>
            <p>
              <strong>pkctechs</strong> was established with a singular objective: to build a lightning-fast, beautifully designed, and completely transparent dashboard that aggregates everything an Indian retail investor needs to track, evaluate, and verify IPO issues in one unified platform.
            </p>
          </section>

          {/* Section 2 - What We Provide */}
          <section>
            <h2 className="text-lg font-bold text-slate-900 mb-3">What We Provide</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <h4 className="text-xs font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                  <ChartBar size={14} weight="bold" className="text-blue-600" aria-hidden="true" />
                  <span>Comprehensive IPO Directory</span>
                </h4>
                <p className="text-xs text-slate-500 font-normal">
                  Live tracking of active, upcoming, and recently listed Mainboard and SME IPOs with full price bands, lot sizes, and issue timelines.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <h4 className="text-xs font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                  <Calculator size={14} weight="bold" className="text-blue-600" aria-hidden="true" />
                  <span>Interactive Investment Calculator</span>
                </h4>
                <p className="text-xs text-slate-500 font-normal">
                  Dynamic calculations for Retail, sHNI (Small HNI), and bHNI (Big HNI) categories with exact lot sizes and maximum allowable UPI limits.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <h4 className="text-xs font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                  <Lightning size={14} weight="bold" className="text-blue-600" aria-hidden="true" />
                  <span>Direct Registrar Allotment Status</span>
                </h4>
                <p className="text-xs text-slate-500 font-normal">
                  Smart routing system that identifies the official registrar for any given IPO and directs users directly to the secure verification page.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <h4 className="text-xs font-bold text-slate-900 mb-1 flex items-center gap-1.5">
                  <Books size={14} weight="bold" className="text-blue-600" aria-hidden="true" />
                  <span>In-Depth Investor Guides</span>
                </h4>
                <p className="text-xs text-slate-500 font-normal">
                  Educational explainers on ASBA bidding, UPI mandate approval timelines, cut-off pricing, and the SEBI lottery allotment mechanism.
                </p>
              </div>
            </div>
          </section>

          {/* Section 3 - Data Architecture & Sourcing */}
          <section>
            <h2 className="text-lg font-bold text-slate-900 mb-3">Data Integrity & Sourcing</h2>
            <p className="mb-3">
              We believe in data accuracy and integrity. Our platform aggregates and normalizes data from verified market sources:
            </p>
            <ul className="list-disc pl-6 space-y-1.5 text-xs text-slate-600">
              <li><strong>Primary Market Feeds:</strong> Live market data streamed via enterprise broker APIs (Upstox Primary Market API).</li>
              <li><strong>Exchange Disclosures:</strong> Official public bidding data and circulars published by the National Stock Exchange of India (NSE) and Bombay Stock Exchange (BSE).</li>
              <li><strong>Registrar Filings:</strong> Basis of allotment documents and registrar announcements from Link Intime, KFintech, Bigshare, Maashitla, and Skyline.</li>
              <li><strong>Issuer Documentation:</strong> Official Draft Red Herring Prospectuses (DRHP) and Red Herring Prospectuses (RHP) filed with SEBI.</li>
            </ul>
          </section>

          {/* Section 4 - Research & Analysis Methodology */}
          <section>
            <h2 className="text-lg font-bold text-slate-900 mb-3">Our Research & Analysis Methodology</h2>
            <p className="mb-3">
              To provide retail investors with objective, institutional-quality insights, our research process follows a rigorous 4-step framework:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs font-bold text-slate-900 block mb-1">1. DRHP & RHP Deep Dive</span>
                <p className="text-xs text-slate-500 font-normal">
                  We analyze issuer filings with SEBI, examining object of issue, promoter background, litigation history, and risk factors before publishing.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs font-bold text-slate-900 block mb-1">2. Financial Statements & Ratio Audit</span>
                <p className="text-xs text-slate-500 font-normal">
                  Our team evaluates 3-year Restated Financials: CAGR Revenue, EBITDA Margins, RoNW/RoE, and Debt-to-Equity ratios.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs font-bold text-slate-900 block mb-1">3. Peer Valuation Benchmarking</span>
                <p className="text-xs text-slate-500 font-normal">
                  We compare asking P/E (Price-to-Earnings) against listed industry peers to determine whether an issue is priced fairly or aggressively.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-xs font-bold text-slate-900 block mb-1">4. Registrar Routing Verification</span>
                <p className="text-xs text-slate-500 font-normal">
                  Direct routing endpoints are verified against BSE/NSE bid books and registrar APIs (Link Intime, KFintech, Bigshare) to prevent broken links.
                </p>
              </div>
            </div>
          </section>

          {/* Section 5 - Editorial Team & Contributors */}
          <section>
            <h2 className="text-lg font-bold text-slate-900 mb-3">Our Editorial & Research Team</h2>
            <p className="text-xs text-slate-500 mb-4">
              pkctechs is led by technology engineers and financial market analysts dedicated to bringing clarity to the primary capital markets:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-sm">
                    PK
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Piyush Kumar Choudhary</h4>
                    <span className="text-[11px] text-slate-500 block">Lead Platform Architect & Data Engineer</span>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Specializes in high-frequency financial data aggregation, Upstox API streaming integrations, and real-time registrar status routing architectures.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-white shadow-2xs">
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-full bg-slate-700 text-white flex items-center justify-center font-bold text-sm">
                    ER
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">pkctechs Primary Market Desk</h4>
                    <span className="text-[11px] text-slate-500 block">IPO Research & DRHP Editorial Team</span>
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Focuses on analyzing Draft Red Herring Prospectuses, SME platform trends, institutional bidding demand, and registrar allotment reconciliation.
                </p>
              </div>
            </div>
          </section>

          {/* Section 6 - Editorial Independence & Fact Checking */}
          <section>
            <h2 className="text-lg font-bold text-slate-900 mb-3">Editorial Independence & Fact-Checking Policy</h2>
            <p className="mb-3">
              pkctechs operates with 100% editorial independence. We do not accept sponsored IPO reviews, paid ratings, or promotional endorsements from issuer companies, merchant bankers, or underwriters. All mathematical calculations, valuation comparisons, and subscription statistics are presented objectively without financial bias.
            </p>
            <p className="text-xs text-slate-500">
              For complete legal terms and regulatory disclaimers, please consult our{' '}
              <Link href="/terms" className="text-slate-900 underline font-medium">Terms of Service</Link>,{' '}
              <Link href="/privacy-policy" className="text-slate-900 underline font-medium">Privacy Policy</Link>, and{' '}
              <Link href="/disclaimer" className="text-slate-900 underline font-medium">Regulatory Disclaimer</Link>.
            </p>
          </section>

          {/* Section 7 - Team & Contact */}
          <section className="border-t border-slate-200 pt-6">
            <h2 className="text-lg font-bold text-slate-900 mb-3">Get in Touch</h2>
            <p className="mb-4">
              Have feedback, data correction requests, or questions? Our team is always eager to hear from fellow market enthusiasts:
            </p>
            <div className="flex flex-wrap gap-4">
              <Link href="/contact" className="btn-dark-primary text-xs">
                Contact Our Team
              </Link>
              <Link href="/ipo-guide" className="px-4 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors">
                Read IPO Guide
              </Link>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
