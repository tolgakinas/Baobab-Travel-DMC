import React from 'react';
import { PageHeader } from '../components/PageHeader';
import { COMPANY_CONTACT } from '../data/dmcData';
import { ShieldCheck, FileText, Lock, Mail, Phone, MapPin, Scale } from 'lucide-react';

interface LegalPageProps {
  mode: 'terms' | 'privacy';
  onNavigatePage: (page: string) => void;
  onNavigateHome: () => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({
  mode,
  onNavigatePage,
  onNavigateHome,
}) => {
  const isTerms = mode === 'terms';

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, page: string) => {
    e.preventDefault();
    onNavigatePage(page);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6]">
      <PageHeader
        title={isTerms ? 'Terms & Conditions' : 'Privacy Policy'}
        subtitle={
          isTerms
            ? 'Official B2B destination management booking terms, TURSAB regulatory compliance, and ground handling policies for international travel trade partners.'
            : 'How Baobab DMC Turkey collects, protects, and processes business inquiry and passenger operational data under EU GDPR and Turkish KVKK Law No. 6698.'
        }
        categoryBadge={isTerms ? 'Legal & Compliance' : 'Data Protection (GDPR & KVKK)'}
        breadcrumbs={[
          { label: 'Home', onClick: onNavigateHome },
          { label: isTerms ? 'Terms & Conditions' : 'Privacy Policy' },
        ]}
        backgroundImage="https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=2000&q=85"
      />

      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-14 space-y-10">
        {/* Legal Document Switcher & Quick Links */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-neutral-200">
          <div className="flex items-center gap-3 text-xs text-neutral-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              Baobab Turizm Seyahat Acentası Ltd. Şti. • TÜRSAB Group A License #{COMPANY_CONTACT.tursabNumber}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <a
              href="/terms"
              onClick={(e) => handleLinkClick(e, 'terms')}
              className={`px-3 py-1.5 rounded border transition-colors ${
                isTerms
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:border-[#F05A28]'
              }`}
            >
              Terms &amp; Conditions
            </a>
            <a
              href="/privacy"
              onClick={(e) => handleLinkClick(e, 'privacy')}
              className={`px-3 py-1.5 rounded border transition-colors ${
                !isTerms
                  ? 'bg-neutral-900 text-white border-neutral-900'
                  : 'bg-white text-neutral-700 border-neutral-300 hover:border-[#F05A28]'
              }`}
            >
              Privacy Policy
            </a>
          </div>
        </div>

        {isTerms ? (
          <article className="bg-white rounded-xl border border-neutral-200 p-7 sm:p-10 space-y-8 text-sm text-neutral-700 leading-relaxed shadow-xs">
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-neutral-900">
                <Scale className="w-4 h-4 text-[#F05A28]" />
                <h2 className="text-xl font-serif font-bold">1. Operator Identity &amp; Licensing</h2>
              </div>
              <p>
                Baobab DMC Turkey (operated by Baobab Turizm Seyahat Acentası Ltd. Şti.) is an officially licensed Group A incoming travel agency and Destination Management Company regulated by the Republic of Türkiye Ministry of Culture and Tourism and registered with the Association of Turkish Travel Agencies (TÜRSAB License <strong>#{COMPANY_CONTACT.tursabNumber}</strong>) under Law No. 1618.
              </p>
              <p>
                These Terms &amp; Conditions govern all B2B proposals, net wholesale tariff agreements, custom FIT itineraries, small-group departures, private gulet charters, and MICE ground operations contracted with Baobab DMC Turkey.
              </p>
            </section>

            <section className="space-y-3">
              <div className="flex items-center gap-2 text-neutral-900">
                <FileText className="w-4 h-4 text-[#F05A28]" />
                <h2 className="text-xl font-serif font-bold">2. Quotations, Deposits &amp; Payment Terms</h2>
              </div>
              <p>
                All proposals issued by Baobab DMC Turkey are quoted in net B2B rates (USD or EUR unless specified otherwise) and remain subject to hotel, domestic flight, hot air balloon, and vessel availability until written confirmation is issued.
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>A standard booking deposit of 25%–30% is required to confirm land services, boutique hotel allocations, and licensed scholar guides.</li>
                <li>Private wooden gulet charters, domestic flights, and non-refundable boutique suite blocks may require higher upfront deposits as stated on the individual pro-forma invoice.</li>
                <li>Final balance settlement is due no later than 30 days prior to arrival (or 45 days for peak-season groups and exclusive venue buyouts).</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-serif font-bold text-neutral-900">3. Amendments, Cancellations &amp; Force Majeure</h2>
              <p>
                Cancellation schedules are defined transparently in each confirmed B2B partner contract. Where third-party suppliers (including Civil Aviation Authority balloon flights in Cappadocia, boutique cave properties, or maritime port authorities) cancel or reschedule due to weather or force majeure, Baobab DMC provides immediate operational re-routing and passes through supplier refunds without hidden administrative surcharges.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-serif font-bold text-neutral-900">4. Ground Operations, Licensing &amp; Passenger Insurance</h2>
              <p>
                All guided sightseeing services are led exclusively by Ministry-licensed professional guides (TUREB), and ground transportation is operated solely with TÜRSAB-registered, commercially insured Mercedes-Benz VIP vehicles and licensed commercial captains for gulet charters. Travelers are strongly advised to hold comprehensive international travel and medical insurance covering adventure activities.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-serif font-bold text-neutral-900">5. Intellectual Property &amp; Governing Law</h2>
              <p>
                All custom itinerary content, photography, and B2B tariff sheets remain the intellectual property of Baobab DMC Turkey unless explicitly granted under a white-label partner agreement. These Terms are governed by the laws of the Republic of Türkiye, with jurisdiction in Istanbul courts.
              </p>
            </section>
          </article>
        ) : (
          <article className="bg-white rounded-xl border border-neutral-200 p-7 sm:p-10 space-y-8 text-sm text-neutral-700 leading-relaxed shadow-xs">
            <section className="space-y-3">
              <div className="flex items-center gap-2 text-neutral-900">
                <Lock className="w-4 h-4 text-[#F05A28]" />
                <h2 className="text-xl font-serif font-bold">1. Data Controller &amp; Regulatory Compliance</h2>
              </div>
              <p>
                Baobab DMC Turkey (Baobab Turizm Seyahat Acentası Ltd. Şti., TÜRSAB License <strong>#{COMPANY_CONTACT.tursabNumber}</strong>) acts as the data controller for business inquiry data and as a data processor for travel trade partner passenger manifests. We process personal data in strict compliance with the Turkish Personal Data Protection Law (KVKK Law No. 6698) and the European Union General Data Protection Regulation (GDPR).
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-serif font-bold text-neutral-900">2. Information We Collect</h2>
              <ul className="list-disc pl-5 space-y-1.5">
                <li><strong>B2B Trade Inquiries:</strong> Agency name, contact person, business email, telephone/WhatsApp number, and itinerary brief submitted via our RFP or consultation forms.</li>
                <li><strong>Operational Passenger Manifests:</strong> Full names, passport numbers (strictly where legally mandated by Turkish hotel check-in, domestic airline ticketing, Civil Aviation balloon registration, or Coast Guard gulet transit logs), dietary requirements, and emergency contacts.</li>
                <li><strong>Technical &amp; Cookie Preferences:</strong> Essential functional storage and optional analytics cookies managed via our GDPR/KVKK Cookie Preferences banner.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-serif font-bold text-neutral-900">3. Purpose of Processing &amp; Data Sharing</h2>
              <p>
                Personal data is used solely to prepare B2B quotations, execute confirmed travel services across Türkiye, and satisfy statutory tourism and aviation reporting requirements. We never sell or rent personal data to third parties. Operational data is shared strictly on a need-to-know basis with vetted accommodation providers, licensed transport operators, domestic airlines, and port authorities.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-xl font-serif font-bold text-neutral-900">4. Retention &amp; Your Data Rights</h2>
              <p>
                B2B commercial records are retained only as long as necessary for active partnerships and Turkish statutory tax/accounting obligations. Under GDPR and KVKK, you have the right to request access, rectification, restriction, portability, or erasure of your personal data at any time by contacting our Operations &amp; Privacy Desk at{' '}
                <a href={`mailto:${COMPANY_CONTACT.email}`} className="text-[#F05A28] font-semibold hover:underline">
                  {COMPANY_CONTACT.email}
                </a>.
              </p>
            </section>
          </article>
        )}

        {/* Direct Legal Contact & Navigation Card */}
        <div className="bg-neutral-900 text-neutral-200 rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <h2 className="text-lg font-serif font-bold text-white">Questions About Our Policies or Compliance?</h2>
            <div className="space-y-1 text-xs text-neutral-300">
              <p className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#F05A28] shrink-0" />
                <span>{COMPANY_CONTACT.turkiyeOffice.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#F05A28] shrink-0" />
                <a href={`mailto:${COMPANY_CONTACT.email}`} className="hover:underline text-white">
                  {COMPANY_CONTACT.email}
                </a>
                <span className="text-neutral-500">•</span>
                <Phone className="w-3.5 h-3.5 text-[#F05A28] shrink-0" />
                <a href={`tel:${COMPANY_CONTACT.phoneRaw}`} className="hover:underline text-white">
                  {COMPANY_CONTACT.phone}
                </a>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold shrink-0">
            <a
              href="/about"
              onClick={(e) => handleLinkClick(e, 'about')}
              className="px-4 py-2 rounded bg-neutral-800 hover:bg-neutral-700 text-white border border-neutral-700 transition-colors"
            >
              About Baobab DMC
            </a>
            <a
              href="/contact"
              onClick={(e) => handleLinkClick(e, 'contact')}
              className="px-4 py-2 rounded bg-[#F05A28] hover:bg-[#D94526] text-white transition-colors"
            >
              Contact Operations Desk
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
