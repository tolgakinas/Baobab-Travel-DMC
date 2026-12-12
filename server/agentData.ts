/**
 * Browser-safe agent data (no Node imports). Shared by server/agentResources.ts,
 * scripts/generate-agent-files.ts and the in-page WebMCP tools (src/webmcp.ts).
 */

export const CANONICAL_ORIGIN = 'https://baobabdmc.com';

export const COMPANY_PROFILE = {
  name: 'Baobab DMC Turkey',
  legalName: 'Baobab Turizm Seyahat Acentasi Ltd. Sti.',
  license: 'TURSAB Group A License #A-15764',
  founded: 2011,
  website: 'https://baobabdmc.com',
  email: 'ops@baobabdmc.com',
  businessHours: 'Mon-Sat: 09:00 AM - 7:00 PM (TRT), 24/7 active tour dispatch',
  turkiyeOffice: {
    title: 'Turkiye Office (HQ)',
    address: 'Abide-i Hurriyet Cd. Blackout 211/67, Sisli, 34381 Istanbul, Turkiye',
    phone: '+90 850 309 31 63',
    whatsapp: '+90 544 836 28 45',
  },
  usaOffice: {
    title: 'USA Office (Branch)',
    address: '30 N Gould St STE 7000, Sheridan, Wyoming 82801, USA',
    phone: '+1 (505) 581 67 07',
  },
  calendlyUrl: 'https://calendly.com/baobabdmc-info/30min',
  accreditations: ['TURSAB #A-15764', 'ASTA', 'ATTA', 'TUREB', 'ITO'],
  sameAs: [
    'https://www.linkedin.com/company/baobab-dmc-turkey',
    'https://www.instagram.com/baobabdmcturkey',
    'https://www.facebook.com/baobabdmcturkey',
    'https://www.youtube.com/@baobabdmcturkey',
  ],
};

export const KEY_DESTINATIONS = [
  {
    id: 'istanbul',
    name: 'Istanbul & Bosphorus',
    airports: 'IST / SAW',
    bestSeason: 'Year-round (Optimal: April-June & September-November)',
    highlights: 'Hagia Sophia, Topkapi Palace, Basilica Cistern, private Bosphorus sunset cruises, Grand Bazaar & Kadikoy culinary trails.',
  },
  {
    id: 'cappadocia',
    name: 'Cappadocia & Central Anatolia',
    airports: 'NAV / ASR',
    bestSeason: 'April through November',
    highlights: 'Sunrise hot air balloons, Rose & Pigeon Valley trekking, Kaymakli & Derinkuyu underground cities, boutique cave hotels.',
  },
  {
    id: 'turkish-riviera',
    name: 'Turkish Riviera & Lycian Coast',
    airports: 'AYT / DLM',
    bestSeason: 'April-June & September-November',
    highlights: 'Lycian Way coastal trekking, Kas & Kekova sunken ruins kayaking, Gocek 12 Islands private wooden gulet charters.',
  },
  {
    id: 'aegean-turkiye',
    name: 'Aegean Turkiye & Ancient Ephesus',
    airports: 'ADB / BJV',
    bestSeason: 'April-November',
    highlights: 'Ephesus Library of Celsus & Terrace Houses, Sirince, Urla vineyards, Pamukkale & Hierapolis, Aphrodisias, Pergamon.',
  },
  {
    id: 'eastern-anatolia',
    name: 'Eastern & Southeastern Anatolia',
    airports: 'GZT / GNY / MQM / VAN',
    bestSeason: 'April-June & September-October',
    highlights: 'Gobeklitepe, Karahantepe, Mount Nemrut, Mardin stone architecture, Gaziantep UNESCO gastronomy, Lake Van & Mount Ararat.',
  },
  {
    id: 'black-sea',
    name: 'Black Sea & Pontic Alps',
    airports: 'TZX / RZV',
    bestSeason: 'June-September',
    highlights: 'Sumela Monastery, Rize tea highlands, Ayder & Pokut cloud forests, Kackar Mountains alpine trekking.',
  },
  {
    id: 'troy-gallipoli',
    name: 'Troy, Gallipoli & North Aegean',
    airports: 'CKZ / IST',
    bestSeason: 'April-October',
    highlights: 'Ancient Troy UNESCO site, Gallipoli Peninsula memorials, Assos Temple of Athena & Mount Ida.',
  },
];

export const SAMPLE_ITINERARIES = [
  {
    title: 'Grand Cultural Odyssey of Anatolia',
    duration: '12 Days',
    regions: ['Istanbul', 'Cappadocia', 'Ephesus', 'Pamukkale', 'Antalya', 'Bodrum'],
    focus: 'Scholar-guided heritage, boutique hotels, and seamless domestic flight connections.',
  },
  {
    title: 'Cappadocia Sunrise & Aegean Heritage',
    duration: '8 Days',
    regions: ['Istanbul', 'Cappadocia', 'Izmir', 'Ephesus'],
    focus: 'Private small groups (2-14 guests), cave suites, valley hikes, and Greco-Roman ruins.',
  },
  {
    title: 'Turquoise Coast Gulet & Lycian Trail',
    duration: '10 Days',
    regions: ['Fethiye', 'Gocek', 'Kas', 'Kekova', 'Antalya'],
    focus: 'Handcrafted private wooden gulet charter paired with coastal Lycian Way hiking stages.',
  },
  {
    title: 'Mesopotamia & Dawn of Civilization',
    duration: '7 Days',
    regions: ['Gaziantep', 'Sanliurfa', 'Gobeklitepe', 'Mount Nemrut', 'Mardin'],
    focus: 'Archaeology-focused overland journey through Southeastern Anatolia and culinary heritage.',
  },
];
