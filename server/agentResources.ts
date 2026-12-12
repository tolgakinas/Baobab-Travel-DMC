import fs from 'fs';
import path from 'path';

export const CANONICAL_ORIGIN = 'https://baobabdmc.com';

export const AGENT_LINK_HEADER = [
  '</llms.txt>; rel="describedby"; type="text/markdown"',
  '</index.md>; rel="alternate"; type="text/markdown"',
  '</.well-known/mcp/server-card.json>; rel="describedby"; type="application/json"',
  '</sitemap.xml>; rel="sitemap"; type="application/xml"',
].join(', ');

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

export const MCP_SERVER_CARD = {
  $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
  version: '1.0.0',
  name: 'baobab-dmc-turkey',
  protocolVersion: '2025-06-18',
  serverInfo: {
    name: 'baobab-dmc-turkey',
    title: 'Baobab DMC Turkey',
    version: '1.0.0',
  },
  description:
    'Official Model Context Protocol (MCP) server for Baobab DMC Turkey (TURSAB Group A License #A-15764). Provides structured read-only access to Turkiye destinations, B2B ground services, sample itinerary frameworks, and official Istanbul HQ and USA branch contact details.',
  endpoint: `${CANONICAL_ORIGIN}/api/mcp`,
  transport: {
    type: 'streamable-http',
    endpoint: '/api/mcp',
  },
  authentication: {
    required: false,
    schemes: [],
  },
  capabilities: {
    tools: {
      listChanged: false,
    },
    resources: {
      subscribe: false,
      listChanged: false,
    },
    prompts: {
      listChanged: false,
    },
  },
  tools: [
    {
      name: 'get_company_profile',
      description:
        'Returns verified legal, licensing (TURSAB A-15764), office addresses, and B2B operational profile for Baobab DMC Turkey.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
    },
    {
      name: 'list_destinations',
      description:
        'Lists key operational regions across Turkiye covered by Baobab DMC Turkey with highlights, airports, and optimal seasons.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
    },
    {
      name: 'list_sample_itineraries',
      description:
        'Returns curated B2B multi-day Turkiye itinerary frameworks available for white-label partner adaptation.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
    },
    {
      name: 'get_contact_details',
      description:
        'Returns Istanbul HQ and USA Branch office contact numbers, email, WhatsApp, business hours, and consultation booking link.',
      inputSchema: {
        type: 'object',
        properties: {},
        additionalProperties: false,
      },
    },
  ],
  resources: [
    {
      uri: 'baobab://llms.txt',
      name: 'Baobab DMC LLMs.txt Guide',
      description: 'Concise Markdown overview of Baobab DMC Turkey services, destinations, and pages.',
      mimeType: 'text/markdown',
    },
    {
      uri: 'baobab://company-profile',
      name: 'Baobab DMC Company Profile (JSON)',
      description: 'Structured JSON business profile including TURSAB licensing, offices, and official sameAs profiles.',
      mimeType: 'application/json',
    },
  ],
  documentationUrl: `${CANONICAL_ORIGIN}/llms.txt`,
  homepageUrl: `${CANONICAL_ORIGIN}/`,
};

/**
 * RFC 9110 Accept header check: returns true if the caller explicitly requests text/markdown
 * with a quality factor >= text/html (or when text/html is not requested).
 */
export function acceptsMarkdown(acceptHeader: string | undefined): boolean {
  if (!acceptHeader) return false;
  const lower = acceptHeader.toLowerCase();
  if (!lower.includes('text/markdown') && !lower.includes('text/x-markdown')) {
    return false;
  }

  let mdQ = -1;
  let htmlQ = -1;

  for (const rawPart of lower.split(',')) {
    const [rawMedia, ...params] = rawPart.trim().split(';');
    const media = rawMedia.trim();
    let q = 1;
    for (const param of params) {
      const [k, v] = param.trim().split('=');
      if (k === 'q' && v !== undefined) {
        const parsed = parseFloat(v);
        if (!Number.isNaN(parsed)) q = parsed;
      }
    }
    if (media === 'text/markdown' || media === 'text/x-markdown') {
      mdQ = Math.max(mdQ, q);
    } else if (media === 'text/html' || media === 'application/xhtml+xml') {
      htmlQ = Math.max(htmlQ, q);
    }
  }

  if (mdQ <= 0) return false;
  return htmlQ < 0 || mdQ >= htmlQ;
}

export function getMarkdownForPath(pathname: string): string | null {
  const normalized = pathname.toLowerCase().replace(/\/+$/, '') || '/';

  if (normalized === '/' || normalized === '/index.md' || normalized === '/index.html') {
    return [
      '# Baobab DMC Turkey — Official B2B Incoming Destination Management Company',
      '',
      '> Official TURSAB Group A licensed (#A-15764) B2B incoming tour operator and ground handler in Istanbul, Turkiye, with a U.S. branch office in Sheridan, Wyoming.',
      '',
      '## Who We Are',
      '- **Legal Entity**: Baobab Turizm Seyahat Acentasi Ltd. Sti.',
      '- **TURSAB License**: Group A #A-15764 (Republic of Turkiye Ministry of Culture and Tourism)',
      '- **Specialty**: Small group tours (2-14 guests), private FIT journeys, Lycian Way trekking, handcrafted wooden gulet charters, boutique cave suites, exclusive historic venues, and 24/7 white-label ground dispatch.',
      '- **Experience**: 15+ years operating across Turkiye with 180+ international B2B tour operator and travel advisor partners.',
      '',
      '## Core B2B Services',
      '- **Small Group Cultural & Archaeological Expeditions**: Led by Ministry-licensed (TUREB) art historians and archaeologists.',
      '- **Active Adventure & Trekking**: Lycian Way coastal stages, Cappadocia valleys, and Kackar alpine trails.',
      '- **Private Gulet Yacht Charters**: Handcrafted wooden gulets cruising Fethiye, Gocek 12 Islands, Kas, and Kekova.',
      '- **Exclusive Historic Venues & MICE**: Byzantine Cisterns, Bosphorus Ottoman waterfront mansions, and Cappadocia cave terraces.',
      '- **VIP Ground Logistics**: Mercedes-Benz VIP Sprinters, airport tarmac Meet & Assist (IST, SAW, ADB, BJV, NAV, AYT), and white-label partner documentation.',
      '',
      '## Key Destinations Covered',
      ...KEY_DESTINATIONS.map((d) => `- **${d.name}** (${d.airports}): ${d.highlights}`),
      '',
      '## Official Contact Details',
      `- **Turkiye HQ**: ${COMPANY_PROFILE.turkiyeOffice.address} | Tel: ${COMPANY_PROFILE.turkiyeOffice.phone} | WhatsApp: ${COMPANY_PROFILE.turkiyeOffice.whatsapp}`,
      `- **USA Branch**: ${COMPANY_PROFILE.usaOffice.address} | Tel: ${COMPANY_PROFILE.usaOffice.phone}`,
      `- **B2B Operations Email**: ${COMPANY_PROFILE.email}`,
      `- **Business Hours**: ${COMPANY_PROFILE.businessHours}`,
      '',
      '## Site Navigation & Resources',
      '- [Destinations](https://baobabdmc.com/destinations)',
      '- [Guided Trips & Expeditions](https://baobabdmc.com/trips)',
      '- [Sample Itinerary Frameworks](https://baobabdmc.com/itineraries)',
      '- [Inbound DMC Services](https://baobabdmc.com/services)',
      '- [Exclusive Venues & Boutique Lodges](https://baobabdmc.com/venues)',
      '- [About Baobab DMC](https://baobabdmc.com/about)',
      '- [Contact Us](https://baobabdmc.com/contact)',
      '- [Partner With Us (B2B)](https://baobabdmc.com/partner)',
      '- [Travel Journal & Blog](https://baobabdmc.com/blog)',
      '- [Terms & Conditions](https://baobabdmc.com/terms)',
      '- [Privacy Policy](https://baobabdmc.com/privacy)',
      '- [LLMs.txt Guide](https://baobabdmc.com/llms.txt)',
      '- [MCP Server Card](https://baobabdmc.com/.well-known/mcp/server-card.json)',
      '',
    ].join('\n');
  }

  if (normalized === '/about' || normalized === '/about.md') {
    return [
      '# About Baobab DMC Turkey',
      '',
      `Baobab DMC Turkey (${COMPANY_PROFILE.legalName}) is a licensed Group A incoming travel agency (**${COMPANY_PROFILE.license}**) headquartered in Istanbul since ${COMPANY_PROFILE.founded}.`,
      '',
      '## Accreditations & Memberships',
      `- ${COMPANY_PROFILE.accreditations.join(', ')}`,
      '- Aligned with Travelife Sustainability, GoTurkiye Sustainable Tourism, and UN Tourism SDGs.',
      '',
      '## Offices',
      `- **Turkiye HQ**: ${COMPANY_PROFILE.turkiyeOffice.address} (${COMPANY_PROFILE.turkiyeOffice.phone})`,
      `- **USA Branch**: ${COMPANY_PROFILE.usaOffice.address} (${COMPANY_PROFILE.usaOffice.phone})`,
      '',
      '## Official Social Profiles',
      ...COMPANY_PROFILE.sameAs.map((u) => `- ${u}`),
      '',
      'See also: [Contact Us](https://baobabdmc.com/contact) | [Terms & Conditions](https://baobabdmc.com/terms) | [Privacy Policy](https://baobabdmc.com/privacy)',
      '',
    ].join('\n');
  }

  if (
    normalized === '/contact' ||
    normalized === '/contact.md' ||
    normalized === '/partner' ||
    normalized === '/partner.md'
  ) {
    return [
      '# Contact & B2B Partnership — Baobab DMC Turkey',
      '',
      'Reach our wholesale ground operations team for 24-hour custom proposals, net B2B tariffs, and white-label tour collaboration across Turkiye.',
      '',
      '## Direct Contact Channels',
      `- **Email**: ${COMPANY_PROFILE.email}`,
      `- **Turkiye Office (HQ)**: ${COMPANY_PROFILE.turkiyeOffice.address} | Tel: ${COMPANY_PROFILE.turkiyeOffice.phone} | WhatsApp: ${COMPANY_PROFILE.turkiyeOffice.whatsapp}`,
      `- **USA Office (Branch)**: ${COMPANY_PROFILE.usaOffice.address} | Tel: ${COMPANY_PROFILE.usaOffice.phone}`,
      `- **Video Consultation**: ${COMPANY_PROFILE.calendlyUrl}`,
      `- **Hours**: ${COMPANY_PROFILE.businessHours}`,
      '',
    ].join('\n');
  }

  if (normalized === '/terms' || normalized === '/terms.md' || normalized === '/legal') {
    return [
      '# Terms & Conditions — Baobab DMC Turkey',
      '',
      `Operated by ${COMPANY_PROFILE.legalName} (${COMPANY_PROFILE.license}).`,
      '',
      '## 1. Scope & Licensing',
      'All B2B ground handling, small group departures, gulet charters, and FIT bookings are operated in compliance with Turkish Law No. 1618 and Ministry of Culture & Tourism regulations.',
      '',
      '## 2. Quotations, Deposits & Settlement',
      '- Quotes are issued in net B2B USD/EUR rates subject to availability until confirmed in writing.',
      '- Standard confirmation deposit: 25%-30% (higher for private gulets and peak suite blocks).',
      '- Final balance due 30 days prior to arrival (45 days for peak-season groups/buyouts).',
      '',
      '## 3. Operations, Force Majeure & Governing Law',
      'Weather-related Civil Aviation or maritime cancellations are re-routed immediately with supplier refunds passed through transparently. Governed by the laws of the Republic of Turkiye (Istanbul courts).',
      '',
      `Contact: ${COMPANY_PROFILE.email} | ${COMPANY_PROFILE.turkiyeOffice.phone}`,
      '',
    ].join('\n');
  }

  if (normalized === '/privacy' || normalized === '/privacy.md') {
    return [
      '# Privacy Policy — Baobab DMC Turkey',
      '',
      `${COMPANY_PROFILE.legalName} (${COMPANY_PROFILE.license}) processes B2B inquiry and operational passenger data in compliance with EU GDPR and Turkish KVKK Law No. 6698.`,
      '',
      '## Data Collected & Purpose',
      '- Business contact details from B2B inquiries and consultation bookings.',
      '- Operational passenger manifests strictly where required for hotel check-in, domestic flights, Civil Aviation balloon registration, and Coast Guard transit logs.',
      '- Personal data is never sold or rented and is shared strictly with vetted operational suppliers on a need-to-know basis.',
      '',
      `## Data Subject Requests`,
      `To request access, correction, or deletion of personal data, email ${COMPANY_PROFILE.email}.`,
      '',
    ].join('\n');
  }

  if (normalized === '/destinations' || normalized === '/destinations.md') {
    return [
      '# Destinations in Turkiye — Baobab DMC Turkey',
      '',
      ...KEY_DESTINATIONS.map(
        (d) => `## ${d.name}\n- **Airports**: ${d.airports}\n- **Best Season**: ${d.bestSeason}\n- **Highlights**: ${d.highlights}\n`
      ),
    ].join('\n');
  }

  if (normalized === '/itineraries' || normalized === '/itineraries.md' || normalized === '/trips' || normalized === '/trips.md') {
    return [
      '# Sample Itinerary Frameworks & Guided Trips — Baobab DMC Turkey',
      '',
      ...SAMPLE_ITINERARIES.map(
        (it) => `## ${it.title} (${it.duration})\n- **Regions**: ${it.regions.join(', ')}\n- **Focus**: ${it.focus}\n`
      ),
      `For full 29+ program details, see ${CANONICAL_ORIGIN}/llms-full.txt`,
      '',
    ].join('\n');
  }

  if (normalized === '/services' || normalized === '/services.md' || normalized === '/venues' || normalized === '/venues.md' || normalized === '/blog' || normalized === '/blog.md') {
    return [
      '# Baobab DMC Turkey — Ground Services, Venues & Field Insights',
      '',
      `- Full overview: ${CANONICAL_ORIGIN}/llms.txt`,
      `- Complete knowledge base: ${CANONICAL_ORIGIN}/llms-full.txt`,
      `- B2B Contact: ${COMPANY_PROFILE.email} | ${COMPANY_PROFILE.turkiyeOffice.phone}`,
      '',
    ].join('\n');
  }

  return null;
}

function readLlmsTxt(rootDir: string): string {
  const candidates = [path.join(rootDir, 'llms.txt'), path.join(rootDir, 'public', 'llms.txt')];
  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf-8');
    }
  }
  return getMarkdownForPath('/') || '# Baobab DMC Turkey';
}

export function handleMcpJsonRpc(body: any, rootDir: string): { status: number; payload: any } {
  if (!body || typeof body !== 'object') {
    return {
      status: 400,
      payload: { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid JSON-RPC request' } },
    };
  }

  const { id = null, method, params } = body;

  if (method === 'notifications/initialized') {
    return { status: 202, payload: null };
  }

  if (method === 'ping') {
    return { status: 200, payload: { jsonrpc: '2.0', id, result: {} } };
  }

  if (method === 'initialize') {
    return {
      status: 200,
      payload: {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: MCP_SERVER_CARD.protocolVersion,
          serverInfo: MCP_SERVER_CARD.serverInfo,
          capabilities: MCP_SERVER_CARD.capabilities,
        },
      },
    };
  }

  if (method === 'tools/list') {
    return {
      status: 200,
      payload: {
        jsonrpc: '2.0',
        id,
        result: { tools: MCP_SERVER_CARD.tools },
      },
    };
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    let data: unknown;
    if (toolName === 'get_company_profile') {
      data = COMPANY_PROFILE;
    } else if (toolName === 'list_destinations') {
      data = KEY_DESTINATIONS;
    } else if (toolName === 'list_sample_itineraries') {
      data = SAMPLE_ITINERARIES;
    } else if (toolName === 'get_contact_details') {
      data = {
        email: COMPANY_PROFILE.email,
        businessHours: COMPANY_PROFILE.businessHours,
        turkiyeOffice: COMPANY_PROFILE.turkiyeOffice,
        usaOffice: COMPANY_PROFILE.usaOffice,
        calendlyUrl: COMPANY_PROFILE.calendlyUrl,
      };
    } else {
      return {
        status: 200,
        payload: {
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Unknown tool: ${String(toolName)}` },
        },
      };
    }

    return {
      status: 200,
      payload: {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          isError: false,
        },
      },
    };
  }

  if (method === 'resources/list') {
    return {
      status: 200,
      payload: {
        jsonrpc: '2.0',
        id,
        result: { resources: MCP_SERVER_CARD.resources },
      },
    };
  }

  if (method === 'resources/read') {
    const uri = params?.uri;
    if (uri === 'baobab://llms.txt') {
      return {
        status: 200,
        payload: {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri, mimeType: 'text/markdown', text: readLlmsTxt(rootDir) }],
          },
        },
      };
    }
    if (uri === 'baobab://company-profile') {
      return {
        status: 200,
        payload: {
          jsonrpc: '2.0',
          id,
          result: {
            contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(COMPANY_PROFILE, null, 2) }],
          },
        },
      };
    }
    return {
      status: 200,
      payload: {
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: `Unknown resource URI: ${String(uri)}` },
      },
    };
  }

  if (method === 'prompts/list') {
    return {
      status: 200,
      payload: { jsonrpc: '2.0', id, result: { prompts: [] } },
    };
  }

  return {
    status: 200,
    payload: {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${String(method)}` },
    },
  };
}
