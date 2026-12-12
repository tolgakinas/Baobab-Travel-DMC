import React from 'react';
import { PageHeader } from '../components/PageHeader';
import { PartnerWithUsSection } from '../components/PartnerWithUsSection';
import { InquiryForm } from '../components/InquiryForm';
import { Handshake, Phone, Mail, MapPin } from 'lucide-react';
import { COMPANY_CONTACT } from '../data/dmcData';
import { useLanguage } from '../context/LanguageContext';

interface PartnerPageProps {
  mode?: 'partner' | 'contact';
  onOpenInquiry: (initialData?: Record<string, any>) => void;
  onOpenCalendly?: (eventTypeId?: string) => void;
  onNavigateHome: () => void;
}

export const PartnerPage: React.FC<PartnerPageProps> = ({
  mode = 'partner',
  onOpenInquiry,
  onOpenCalendly,
  onNavigateHome
}) => {
  const { t } = useLanguage();
  const isContact = mode === 'contact';

  return (
    <div className="min-h-screen bg-white">
      <PageHeader
        title={isContact ? 'Contact Baobab DMC Turkey' : t('pages.partner.title')}
        subtitle={
          isContact
            ? 'Reach our Istanbul operations headquarters or U.S. branch office for B2B tour proposals, wholesale net tariffs, private gulet charters, and 24/7 ground dispatch.'
            : t('pages.partner.subtitle')
        }
        categoryBadge={isContact ? 'Istanbul HQ & USA Branch' : t('pages.partner.badge')}
        breadcrumbs={[
          { label: 'Home', onClick: onNavigateHome },
          { label: isContact ? 'Contact Us' : t('nav.partner') }
        ]}
        backgroundImage="https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?auto=format&fit=crop&w=2000&q=85"
        actionButton={{
          label: t('pages.partner.cta'),
          onClick: () => onOpenInquiry({ source: isContact ? 'Contact Page' : 'Partner Page' }),
          icon: <Handshake className="w-4 h-4" />
        }}
        secondaryButton={onOpenCalendly ? {
          label: t('pages.partner.bookCall'),
          onClick: () => onOpenCalendly('b2b-discovery')
        } : undefined}
      />

      <div className="py-6">
        {/* Direct Contact Cards */}
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-10">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="p-6 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
              <Mail className="w-5 h-5 text-[#F05A28]" />
              <h2 className="font-bold text-neutral-900 text-sm">Direct B2B Email</h2>
              <p className="text-xs text-neutral-500">24-hour turnaround for tailored quotes</p>
              <a href={`mailto:${COMPANY_CONTACT.email}`} className="text-xs font-semibold text-[#F05A28] hover:underline block pt-1">
                {COMPANY_CONTACT.email}
              </a>
            </div>

            <div className="p-6 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
              <Phone className="w-5 h-5 text-[#F05A28]" />
              <h2 className="font-bold text-neutral-900 text-sm">Phone &amp; WhatsApp</h2>
              <p className="text-xs text-neutral-500">Direct operator &amp; operations concierge</p>
              <a href={`tel:${COMPANY_CONTACT.phoneRaw}`} className="text-xs font-semibold text-[#F05A28] hover:underline block pt-1">
                TR: {COMPANY_CONTACT.phone}
              </a>
              <a href={`tel:${COMPANY_CONTACT.phoneUsRaw}`} className="text-xs font-semibold text-neutral-700 hover:underline block">
                US: {COMPANY_CONTACT.phoneUs}
              </a>
            </div>

            <div className="p-6 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
              <MapPin className="w-5 h-5 text-[#F05A28]" />
              <h2 className="font-bold text-neutral-900 text-sm">Istanbul Headquarters</h2>
              <p className="text-xs text-neutral-500">TÜRSAB License #{COMPANY_CONTACT.tursabNumber}</p>
              <span className="text-xs text-neutral-700 block pt-1">
                {COMPANY_CONTACT.turkiyeOffice.address}
              </span>
            </div>

            <div className="p-6 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2">
              <MapPin className="w-5 h-5 text-cyan-600" />
              <h2 className="font-bold text-neutral-900 text-sm">USA Branch Office</h2>
              <p className="text-xs text-neutral-500">{COMPANY_CONTACT.businessHours}</p>
              <span className="text-xs text-neutral-700 block pt-1">
                {COMPANY_CONTACT.usaOffice.address}
              </span>
            </div>
          </div>
        </div>

        <PartnerWithUsSection
          onOpenInquiry={() => onOpenInquiry({ source: isContact ? 'Contact Page' : 'Partner Page' })}
          onOpenCalendly={() => onOpenCalendly?.('b2b-discovery')}
        />

        {/* RFP Inquiry Form */}
        <div id="contact-form">
          <InquiryForm />
        </div>
      </div>
    </div>
  );
};
