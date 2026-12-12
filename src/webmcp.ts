/**
 * WebMCP: exposes site tools to in-browser AI agents via navigator.modelContext.
 * https://github.com/webmachinelearning/webmcp
 *
 * Loaded as its own entry script from index.html so the tools register on page
 * load, independently of the React app. Data comes from the same browser-safe
 * module that backs the /api/mcp server, so both stay in sync.
 */
import { CANONICAL_ORIGIN, COMPANY_PROFILE, KEY_DESTINATIONS, SAMPLE_ITINERARIES } from '../server/agentData';

type JsonSchema = Record<string, unknown>;

interface ToolResult {
  content: { type: 'text'; text: string }[];
  isError?: boolean;
}

interface WebMcpTool {
  name: string;
  title?: string;
  description: string;
  inputSchema: JsonSchema;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: Record<string, unknown>) => Promise<ToolResult> | ToolResult;
}

interface ModelContext {
  registerTool?: (tool: WebMcpTool) => unknown;
  provideContext?: (context: { tools: WebMcpTool[] }) => unknown;
}

const PAGES: Record<string, string> = {
  home: '/',
  destinations: '/destinations',
  trips: '/trips',
  itineraries: '/itineraries',
  services: '/services',
  venues: '/venues',
  about: '/about',
  blog: '/blog',
  partner: '/partner',
  contact: '/contact',
  terms: '/terms',
  privacy: '/privacy',
};

const EMPTY_INPUT: JsonSchema = { type: 'object', properties: {}, additionalProperties: false };

const json = (data: unknown): ToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
});

const tools: WebMcpTool[] = [
  {
    name: 'get_company_profile',
    title: 'Company profile',
    description:
      'Returns the verified legal name, TURSAB license (A-15764), founding year, offices, accreditations and official profiles of Baobab DMC Turkey, a B2B destination management company in Turkey.',
    inputSchema: EMPTY_INPUT,
    annotations: { readOnlyHint: true },
    execute: () => json(COMPANY_PROFILE),
  },
  {
    name: 'get_contact_details',
    title: 'Contact details',
    description:
      'Returns Baobab DMC Turkey contact details: email, Istanbul HQ and USA branch phone numbers and addresses, WhatsApp, business hours and the consultation booking link.',
    inputSchema: EMPTY_INPUT,
    annotations: { readOnlyHint: true },
    execute: () =>
      json({
        email: COMPANY_PROFILE.email,
        businessHours: COMPANY_PROFILE.businessHours,
        turkiyeOffice: COMPANY_PROFILE.turkiyeOffice,
        usaOffice: COMPANY_PROFILE.usaOffice,
        calendlyUrl: COMPANY_PROFILE.calendlyUrl,
        contactPage: `${CANONICAL_ORIGIN}/contact`,
      }),
  },
  {
    name: 'list_destinations',
    title: 'List destinations',
    description:
      'Lists the regions of Turkiye that Baobab DMC Turkey operates in (Istanbul, Cappadocia, Lycian Coast, Aegean, Eastern Anatolia, Black Sea, Troy & Gallipoli) with highlights, gateway airports and best seasons. Optionally filter by a keyword.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Optional keyword to filter destinations, e.g. "Cappadocia" or "hiking".',
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
    execute: ({ query }) => {
      const q = typeof query === 'string' ? query.trim().toLowerCase() : '';
      const results = q
        ? KEY_DESTINATIONS.filter((d) => JSON.stringify(d).toLowerCase().includes(q))
        : KEY_DESTINATIONS;
      return json({ count: results.length, destinations: results });
    },
  },
  {
    name: 'list_sample_itineraries',
    title: 'List sample itineraries',
    description:
      'Returns sample multi-day Turkiye itinerary frameworks that travel-trade partners can adapt under their own brand, with duration, regions and focus.',
    inputSchema: EMPTY_INPUT,
    annotations: { readOnlyHint: true },
    execute: () => json({ count: SAMPLE_ITINERARIES.length, itineraries: SAMPLE_ITINERARIES }),
  },
  {
    name: 'navigate_to_page',
    title: 'Open a page',
    description:
      'Opens a section of the Baobab DMC Turkey website in the current tab, e.g. the contact page to send an inquiry or the trips page to browse guided tours.',
    inputSchema: {
      type: 'object',
      properties: {
        page: {
          type: 'string',
          enum: Object.keys(PAGES),
          description: 'The page to open.',
        },
      },
      required: ['page'],
      additionalProperties: false,
    },
    execute: ({ page }) => {
      const target = typeof page === 'string' ? PAGES[page] : undefined;
      if (!target) {
        return {
          content: [{ type: 'text', text: `Unknown page. Use one of: ${Object.keys(PAGES).join(', ')}.` }],
          isError: true,
        };
      }
      if (window.location.pathname !== target) {
        window.history.pushState({}, '', target);
        // The React app re-reads the URL on popstate
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
      window.scrollTo({ top: 0 });
      return { content: [{ type: 'text', text: `Opened ${CANONICAL_ORIGIN}${target}` }] };
    },
  },
];

function registerWebMcpTools() {
  const modelContext = (navigator as Navigator & { modelContext?: ModelContext }).modelContext;
  if (!modelContext) return;

  if (typeof modelContext.registerTool === 'function') {
    for (const tool of tools) {
      try {
        modelContext.registerTool(tool);
      } catch (error) {
        console.warn(`[WebMCP] Could not register tool "${tool.name}"`, error);
      }
    }
  } else if (typeof modelContext.provideContext === 'function') {
    try {
      modelContext.provideContext({ tools });
    } catch (error) {
      console.warn('[WebMCP] Could not provide tools', error);
    }
  }
}

registerWebMcpTools();
