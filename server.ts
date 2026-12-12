import express from 'express';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { Resend } from 'resend';
import { GoogleGenAI } from '@google/genai';
import {
  AGENT_LINK_HEADER,
  MCP_SERVER_CARD,
  acceptsMarkdown,
  getMarkdownForPath,
  handleMcpJsonRpc,
} from './server/agentResources';
import { createRouteMatcher, loadTripSlugs } from './server/siteRoutes';

dotenv.config();

const app = express();
const PORT = 3000;

// Enable trust proxy for Cloud Run, Cloudflare, load balancers and reverse proxies
app.set('trust proxy', true);

// Global CORS & multi-domain headers (supports both www. and apex domain)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Accept, Origin');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true, limit: '30mb' }));

// Lazy-initialized Gemini AI Client
let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({ apiKey });
  }
  return geminiClient;
}

// Lazy-initialized Resend client
let resendClient: Resend | null = null;
function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey === 'MY_RESEND_API_KEY' || apiKey.trim() === '') {
    return null;
  }
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

// Format sender email address with display label
function getSenderAddress(label: string = 'Baobab DMC Turkey'): string {
  const envFrom = process.env.RESEND_FROM_EMAIL;
  if (!envFrom || envFrom.trim() === '') {
    return `${label} <onboarding@resend.dev>`;
  }
  if (envFrom.includes('<') && envFrom.includes('>')) {
    return envFrom;
  }
  return `${label} <${envFrom.trim()}>`;
}

// Destination recipient email addresses configured via INQUIRY_RECEIVER_EMAIL (defaults to info@baobabdmc.com)
function getInternalRecipients(): string[] {
  const envRecipients = (process.env.INQUIRY_RECEIVER_EMAIL?.trim() || 'info@baobabdmc.com')
    .split(',')
    .map(e => e.trim())
    .filter(Boolean);
  return envRecipients.length > 0 ? envRecipients : ['info@baobabdmc.com'];
}

// Health Check API
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    resendConfigured: Boolean(process.env.RESEND_API_KEY && process.env.RESEND_API_KEY !== 'MY_RESEND_API_KEY'),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    timestamp: new Date().toISOString(),
  });
});

// API Route: AI Photo Examination & SEO Metadata Generation
app.post('/api/analyze-photo', async (req, res) => {
  try {
    const { 
      base64Image, 
      imageUrl, 
      mimeType = 'image/jpeg', 
      originalName = 'photo.jpg', 
      categoryHint, 
      locationHint, 
      descriptionHint,
      titleHint,
      captionHint,
      altTextHint
    } = req.body;

    const effectiveDescription = (descriptionHint || '').trim();
    const rawImage = (base64Image || imageUrl || '').trim();

    if (!rawImage && !effectiveDescription) {
      return res.status(400).json({
        success: false,
        error: 'Please provide either an image URL or a Search Engine Indexing Description.'
      });
    }

    // Resolve base64 data if URL was supplied
    let resolvedBase64: string | null = null;
    let resolvedMime: string = mimeType;

    if (rawImage.startsWith('data:')) {
      const parts = rawImage.split(',');
      resolvedBase64 = parts[1] || null;
      const mimeMatch = parts[0].match(/data:(.*?);/);
      if (mimeMatch) resolvedMime = mimeMatch[1];
    } else if (rawImage.startsWith('http://') || rawImage.startsWith('https://')) {
      try {
        const fetchRes = await fetch(rawImage, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (fetchRes.ok) {
          const arrBuf = await fetchRes.arrayBuffer();
          resolvedBase64 = Buffer.from(arrBuf).toString('base64');
          resolvedMime = fetchRes.headers.get('content-type') || mimeType;
        }
      } catch (e) {
        // Non-fatal, will analyze with textual description
      }
    } else if (rawImage.length > 50 && !rawImage.includes(' ')) {
      resolvedBase64 = rawImage;
    }

    const gemini = getGeminiClient();

    if (gemini) {
      const prompt = `You are a senior SEO copywriter and luxury travel curator for Baobab DMC Turkey, an inbound luxury B2B Tour Operator & Destination Management Company in Turkey.

${effectiveDescription ? `PRIMARY REFERENCE (Search Engine Indexing Description provided by user):
"${effectiveDescription}"

CRITICAL INSTRUCTION: The user has provided this "Search Engine Indexing Description" as their primary reference. You MUST use this description as the authoritative reference to accurately deduce, infer, and populate all the remaining unfilled parts:` : `Examine this Turkey travel photograph and provide structured, high-ranking SEO metadata:`}

Return valid JSON with these exact keys:
- "title": A concise, engaging, keyword-rich headline for the photo (5-8 words, e.g. "Sunrise Hot Air Balloons Over Göreme Valley").
- "location": The specific Turkish city, landmark, or district (e.g. "Göreme, Cappadocia", "Bosphorus Strait, Istanbul", "Ancient Ephesus, Selçuk", "Ölüdeniz & Fethiye Coast", "Bodrum Peninsula", "Pamukkale Travertines", "Sumela Monastery, Trabzon").
- "category": Choose the single closest category from: ["Cappadocia & Balloons", "Istanbul & Bosphorus", "Aegean & Classical Ruins", "Turquoise Coast & Gulets", "Black Sea & Highlands", "Eastern Anatolia & Mesopotamia", "Gastronomy & Bazaars", "Luxury Boutique Venues"].
- "altText": An accessibility-compliant, descriptive alt text under 125 characters summarizing the scene.
- "caption": A compelling 1-2 sentence travel brochure/catalog summary highlighting what makes this scene memorable for small groups or private travelers.
- "description": ${effectiveDescription ? `Polished 2-3 sentence overview for search engine indexing, preserving all facts from: "${effectiveDescription}"` : `A thorough 2-3 sentence overview describing the visual elements, architectural/geological features, atmosphere, time of day, and location for search engine indexing.`}
- "seoKeywords": An array of 6-8 search terms for Google/Bing image search (e.g. ["Cappadocia hot air balloons", "Turkey DMC travel", "Goreme fairy chimneys", "luxury Turkey small group tour"]).

Hints provided:
${locationHint ? `Existing Location: ${locationHint}, ` : ''}${categoryHint ? `Existing Category: ${categoryHint}, ` : ''}${titleHint ? `Existing Title: ${titleHint}, ` : ''}File: ${originalName}.
Return valid JSON only.`;

      // Try gemini-3.8-flash first, and if unavailable/busy, try gemini-3.1-flash-lite
      const candidateModels = ['gemini-3.8-flash', 'gemini-3.1-flash-lite'];

      for (const model of candidateModels) {
        try {
          const contents: any[] = [];
          if (resolvedBase64) {
            contents.push({
              inlineData: {
                mimeType: resolvedMime || 'image/jpeg',
                data: resolvedBase64
              }
            });
          }
          contents.push(prompt);

          const aiResponse = await gemini.models.generateContent({
            model,
            contents,
            config: {
              responseMimeType: 'application/json'
            }
          });

          const textOutput = aiResponse.text || '{}';
          const parsed = JSON.parse(textOutput);

          return res.json({
            success: true,
            source: `gemini-ai (${model})`,
            analysis: {
              title: parsed.title || 'Curated Turkey Travel Experience',
              caption: parsed.caption || 'Authentic regional discovery and cultural heritage in Turkey.',
              description: parsed.description || effectiveDescription || 'High-resolution travel imagery curated for bespoke and small group Turkey itineraries.',
              altText: parsed.altText || 'Scenic Turkey landscape and cultural landmark by Baobab DMC',
              location: parsed.location || locationHint || 'Turkiye',
              category: parsed.category || categoryHint || 'Cappadocia & Balloons',
              seoKeywords: Array.isArray(parsed.seoKeywords) ? parsed.seoKeywords : [
                'Turkey DMC', 'Turkey tours', 'Inbound Turkish ground operator', 'Bespoke travel Turkey'
              ]
            }
          });
        } catch (aiErr: any) {
          console.warn(`[Gemini AI ${model} Photo Analysis Warning]:`, aiErr?.message || aiErr);
          // try next model
        }
      }
    }

    // Fallback rule-based SEO metadata generation from Search Engine Indexing Description or filename
    const cleanFileName = originalName.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
    let fallbackLocation = locationHint || (cleanFileName.length > 3 ? cleanFileName : 'Turkiye');
    let fallbackCategory = categoryHint || 'Cappadocia & Balloons';

    if (effectiveDescription) {
      const lowerDesc = effectiveDescription.toLowerCase();
      // Extract location
      if (lowerDesc.includes('goreme') || lowerDesc.includes('göreme')) fallbackLocation = 'Göreme, Cappadocia';
      else if (lowerDesc.includes('cappadocia') || lowerDesc.includes('fairy chimney') || lowerDesc.includes('uchisar') || lowerDesc.includes('urgup')) fallbackLocation = 'Cappadocia';
      else if (lowerDesc.includes('bosphorus') || lowerDesc.includes('sultanahmet') || lowerDesc.includes('galata') || lowerDesc.includes('istanbul')) fallbackLocation = 'Istanbul & Bosphorus';
      else if (lowerDesc.includes('ephesus') || lowerDesc.includes('selcuk') || lowerDesc.includes('selçuk')) fallbackLocation = 'Ancient Ephesus, Selçuk';
      else if (lowerDesc.includes('bodrum')) fallbackLocation = 'Bodrum Peninsula';
      else if (lowerDesc.includes('fethiye') || lowerDesc.includes('oludeniz') || lowerDesc.includes('ölüdeniz') || lowerDesc.includes('lycian')) fallbackLocation = 'Fethiye & Turquoise Coast';
      else if (lowerDesc.includes('antalya') || lowerDesc.includes('kas') || lowerDesc.includes('kalkan')) fallbackLocation = 'Antalya & Mediterranean Coast';
      else if (lowerDesc.includes('pamukkale') || lowerDesc.includes('hierapolis')) fallbackLocation = 'Pamukkale Travertines';
      else if (lowerDesc.includes('black sea') || lowerDesc.includes('trabzon') || lowerDesc.includes('sumela') || lowerDesc.includes('rize')) fallbackLocation = 'Black Sea & Highlands';
      else if (lowerDesc.includes('mardin') || lowerDesc.includes('mesopotamia') || lowerDesc.includes('gobeklitepe')) fallbackLocation = 'Eastern Anatolia & Mesopotamia';

      // Infer category
      if (lowerDesc.includes('balloon') || lowerDesc.includes('cappadocia') || lowerDesc.includes('fairy chimney')) fallbackCategory = 'Cappadocia & Balloons';
      else if (lowerDesc.includes('bosphorus') || lowerDesc.includes('istanbul') || lowerDesc.includes('mosque') || lowerDesc.includes('palace')) fallbackCategory = 'Istanbul & Bosphorus';
      else if (lowerDesc.includes('ephesus') || lowerDesc.includes('ruin') || lowerDesc.includes('ancient') || lowerDesc.includes('aegean')) fallbackCategory = 'Aegean & Classical Ruins';
      else if (lowerDesc.includes('gulet') || lowerDesc.includes('yacht') || lowerDesc.includes('coast') || lowerDesc.includes('sea') || lowerDesc.includes('beach')) fallbackCategory = 'Turquoise Coast & Gulets';
      else if (lowerDesc.includes('black sea') || lowerDesc.includes('highland') || lowerDesc.includes('tea') || lowerDesc.includes('plateau')) fallbackCategory = 'Black Sea & Highlands';
      else if (lowerDesc.includes('mardin') || lowerDesc.includes('mesopotamia') || lowerDesc.includes('nemrut')) fallbackCategory = 'Eastern Anatolia & Mesopotamia';
      else if (lowerDesc.includes('food') || lowerDesc.includes('bazaar') || lowerDesc.includes('culinary') || lowerDesc.includes('spice')) fallbackCategory = 'Gastronomy & Bazaars';
      else if (lowerDesc.includes('hotel') || lowerDesc.includes('boutique') || lowerDesc.includes('resort')) fallbackCategory = 'Luxury Boutique Venues';
    }

    const derivedTitle = titleHint || (effectiveDescription 
      ? effectiveDescription.split('.')[0].slice(0, 60).trim()
      : `${cleanFileName.charAt(0).toUpperCase() + cleanFileName.slice(1)} - Authentic Turkey Experience`);

    const derivedAlt = altTextHint || (effectiveDescription
      ? effectiveDescription.slice(0, 120).trim()
      : `Scenic view of ${fallbackLocation} in Turkey for guided tours and itineraries`);

    const derivedCaption = captionHint || (effectiveDescription
      ? `${effectiveDescription.split('.')[0].trim()}. Curated by Baobab DMC Turkey for luxury bespoke itineraries.`
      : `Exclusive small group discovery highlighting the natural landscapes and cultural heritage of ${fallbackLocation}.`);

    return res.json({
      success: true,
      source: 'smart-heuristic-seo',
      analysis: {
        title: derivedTitle,
        caption: derivedCaption,
        description: effectiveDescription || `High-resolution photograph featuring ${fallbackLocation}. Professionally curated for inbound luxury tour operators, FIT itineraries, and travel advisors partnering with Baobab DMC Turkey.`,
        altText: derivedAlt,
        location: fallbackLocation,
        category: fallbackCategory,
        seoKeywords: [
          `${fallbackLocation} Turkey`,
          'Turkey DMC ground operator',
          'Baobab DMC Turkey tours',
          'Authentic Turkey travel photography',
          'B2B travel trade partner Turkey',
          'Small group guided expeditions'
        ]
      }
    });
  } catch (error: any) {
    console.error('[Analyze Photo Error]:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to analyze photo for SEO.'
    });
  }
});

// API Route: AI Blog SEO, AEO & AIO Optimization Engine
app.post('/api/optimize-blog', async (req, res) => {
  try {
    const { 
      title = '', 
      excerpt = '', 
      category = 'Destination Guide', 
      content = {}, 
      geoData = {}, 
      seoKeywords = [], 
      targetAudience = 'International Tour Operators, Travel Advisors & Discerning Travelers',
      currentSlug = ''
    } = req.body;

    const sectionsText = Array.isArray(content.sections) 
      ? content.sections.map((s: any) => `### ${s.heading}\n${Array.isArray(s.body) ? s.body.join('\n') : s.body || ''}`).join('\n\n')
      : '';
    const faqsText = Array.isArray(content.faqs)
      ? content.faqs.map((f: any) => `Q: ${f.q}\nA: ${f.a}`).join('\n\n')
      : '';
    const fullArticleContent = `
Title: ${title}
Category: ${category}
Region: ${geoData?.region || 'Turkiye Nationwide'}
Key Cities: ${Array.isArray(geoData?.keyCities) ? geoData.keyCities.join(', ') : ''}
Coordinates: ${geoData?.coordinates || '39.0000° N, 35.0000° E'}
Target Audience: ${targetAudience}
Existing Excerpt: ${excerpt}
Existing Keywords: ${Array.isArray(seoKeywords) ? seoKeywords.join(', ') : ''}

Intro:
${content.intro || ''}

Sections:
${sectionsText}

FAQs:
${faqsText}

Conclusion:
${content.conclusion || ''}
    `.trim();

    const gemini = getGeminiClient();

    if (gemini) {
      try {
        const prompt = `You are the World's Leading Travel SEO, AEO (Answer Engine Optimization), and AIO (AI Overview Optimization) Architect & Senior Copywriter for Baobab DMC Turkey (A-Grade TÜRSAB Licensed Incoming Tour Operator #15764).

Analyze and optimize this travel blog article to rank #1 on Google SERPs, trigger Google Featured Snippets, be cited verbatim in Perplexity, ChatGPT & Gemini answers (AEO), and be featured prominently in Google AI Overviews (AIO).

Article Content:
"""
${fullArticleContent}
"""

You must generate an exhaustive optimization response in valid JSON with these EXACT keys and format:
{
  "metaTitle": "High-CTR, 50-59 character meta title including primary keyword and '| Baobab DMC'",
  "metaDescription": "145-158 character compelling meta description with strong hook, primary location keyword, and clear value proposition",
  "slug": "clean-canonical-seo-optimized-url-slug-without-stop-words",
  "primaryKeywords": ["3-5 core search queries with high commercial/travel intent"],
  "secondaryKeywords": ["6-8 semantic LSI long-tail keywords"],
  "searchIntent": "Informational" or "Commercial / B2B Ground Operations" or "Transactional",
  "readingTimeMinutes": 6,
  "aeoDirectAnswer": "A 45-58 word direct, factual, authoritative summary specifically structured for Google Featured Snippets, Siri/voice assistants, ChatGPT and Perplexity AI citations. Must directly answer the core topic question without fluff.",
  "aioKeyTakeaways": [
    "4-6 high-density, authoritative bullet points summarizing the key facts, operational advice, and regional insights for Google AI Overviews and LLM ingestion"
  ],
  "semanticEntities": [
    "8-12 named entities, geographical landmarks, UNESCO designations, airports, and Turkish operational terms"
  ],
  "suggestedFaqs": [
    {
      "q": "Clear, conversational question matching high-intent Google PAA / voice search queries",
      "a": "Authoritative, 2-3 sentence direct answer providing actionable travel insight."
    }
  ],
  "enhancedIntro": "An enhanced, highly engaging 3-4 sentence introduction that incorporates primary semantic entities naturally, hooks the reader, and establishes E-E-A-T (Experience, Expertise, Authoritativeness, Trustworthiness).",
  "enhancedConclusion": "A compelling 2-3 sentence conclusion reinforcing DMC authority and encouraging B2B trade partnerships or custom tour inquiries.",
  "scores": {
    "overallScore": 95,
    "seoScore": 96,
    "aeoScore": 94,
    "aioScore": 95
  },
  "auditChecklist": [
    { "item": "Title Length & Keyword Prominence (50-60 chars)", "passed": true, "tip": "Optimized to 56 characters with brand differentiator" },
    { "item": "Meta Description CTR & Intent (145-160 chars)", "passed": true, "tip": "Includes location, unique selling point, and action trigger" },
    { "item": "AEO Answer Snippet Clarity (40-60 words)", "passed": true, "tip": "Directly formatted for zero-click answer engines" },
    { "item": "AIO Entity Density & Grounding", "passed": true, "tip": "Extracted key regional entities and licensed DMC credentials" },
    { "item": "FAQ Structure for Voice & PAA Indexing", "passed": true, "tip": "Structured with 3+ conversational Q&A pairs" },
    { "item": "Schema.org Rich Data Compliance", "passed": true, "tip": "Complete BlogPosting, FAQPage, and TouristDestination graph ready" }
  ],
  "recommendations": [
    "3 specific, actionable expert recommendations to further improve search engine dominance and B2B lead generation"
  ],
  "schemaJsonLd": {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "headline": "...",
        "description": "...",
        "author": {
          "@type": "Organization",
          "name": "Baobab DMC Turkey",
          "url": "https://baobabdmcturkey.com",
          "legalName": "Baobab Destination Management Company",
          "award": "TÜRSAB Licensed A-Grade Operator #15764"
        },
        "publisher": {
          "@type": "Organization",
          "name": "Baobab DMC Turkey"
        }
      }
    ]
  }
}

Return strictly valid JSON only.`;

        const aiResponse = await gemini.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: [prompt],
          config: {
            responseMimeType: 'application/json'
          }
        });

        const textOutput = aiResponse.text || '{}';
        const parsed = JSON.parse(textOutput);

        return res.json({
          success: true,
          source: 'gemini-ai',
          optimization: {
            metaTitle: parsed.metaTitle || `${title} | Baobab DMC Turkey`,
            metaDescription: parsed.metaDescription || excerpt || `${title} - In-depth guide and travel logistics for Turkey with Baobab DMC.`,
            slug: parsed.slug || currentSlug || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
            primaryKeywords: Array.isArray(parsed.primaryKeywords) ? parsed.primaryKeywords : [title, 'Turkey DMC', 'Turkey Travel Guide'],
            secondaryKeywords: Array.isArray(parsed.secondaryKeywords) ? parsed.secondaryKeywords : ['Inbound Turkey operator', 'Turkey small group tours'],
            searchIntent: parsed.searchIntent || 'Informational',
            readingTimeMinutes: parsed.readingTimeMinutes || 6,
            aeoDirectAnswer: parsed.aeoDirectAnswer || `Authoritative destination briefing and ground logistics for ${title}, curated by licensed Turkish incoming DMC operators.`,
            aioKeyTakeaways: Array.isArray(parsed.aioKeyTakeaways) ? parsed.aioKeyTakeaways : [
              `Comprehensive overview covering ${geoData?.region || 'Turkey'} travel logistics and highlights.`,
              'Licensed A-Grade TÜRSAB operations ensure seamless private and small group travel.',
              'Field-tested timing, local cultural etiquette, and private transport recommendations.'
            ],
            semanticEntities: Array.isArray(parsed.semanticEntities) ? parsed.semanticEntities : [
              'Baobab DMC Turkey', 'TÜRSAB License #15764', geoData?.region || 'Turkiye', ...(geoData?.keyCities || [])
            ],
            suggestedFaqs: Array.isArray(parsed.suggestedFaqs) ? parsed.suggestedFaqs : [],
            enhancedIntro: parsed.enhancedIntro || content.intro || '',
            enhancedConclusion: parsed.enhancedConclusion || content.conclusion || '',
            scores: parsed.scores || { overallScore: 92, seoScore: 94, aeoScore: 90, aioScore: 92 },
            auditChecklist: Array.isArray(parsed.auditChecklist) ? parsed.auditChecklist : [],
            recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [
              'Ensure all section images include high-resolution WebP compression and rich descriptive alt text.',
              'Embed structured FAQPage JSON-LD schema to secure Google Rich Snippet placement.',
              'Add internal links to related destination packages and private B2B tariff inquiry pages.'
            ],
            schemaJsonLd: typeof parsed.schemaJsonLd === 'object' ? JSON.stringify(parsed.schemaJsonLd, null, 2) : (parsed.schemaJsonLd || '')
          }
        });
      } catch (geminiError: any) {
        console.warn('[Gemini AI Blog Optimization Warning]:', geminiError?.message || geminiError);
        // Fall back to rule-based algorithmic optimizer below
      }
    }

    // High-performance Heuristic & Rule-Based SEO/AEO/AIO Engine
    const cleanSlug = (currentSlug || title)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    const regionName = geoData?.region || 'Turkiye';
    const cityList = Array.isArray(geoData?.keyCities) && geoData.keyCities.length > 0 
      ? geoData.keyCities.slice(0, 3).join(', ') 
      : 'Istanbul, Cappadocia & Coast';

    const cleanTitle = title || 'Curated Turkey Destination & Logistics Guide';
    const metaTitle = cleanTitle.length <= 48 
      ? `${cleanTitle} | Baobab DMC Turkey` 
      : cleanTitle.slice(0, 58);

    const metaDescription = excerpt && excerpt.length >= 120 && excerpt.length <= 160
      ? excerpt
      : `Explore our field-tested ${cleanTitle.toLowerCase()} featuring ${regionName} travel logistics, vetted routes, and B2B ground insights by Baobab DMC Turkey.`.slice(0, 158);

    const primaryKeywords = [
      `${cleanTitle} Turkey`,
      `${regionName} travel guide 2026`,
      'Turkey DMC ground operator',
      'Turkiye guided group expeditions'
    ];

    const secondaryKeywords = [
      `best time to visit ${regionName}`,
      `${cityList} itinerary logistics`,
      'licensed Turkish tour company',
      'B2B Turkey travel partner',
      'luxury boutique Turkey travel'
    ];

    const aeoDirectAnswer = `For travelers visiting ${regionName}, comprehensive ground logistics, verified private transfers, and TÜRSAB-licensed guides ensure seamless exploration across ${cityList}. Optimal travel is achieved with pre-arranged itineraries, boutique accommodation, and 24/7 localized operations support from Baobab DMC.`;

    const aioKeyTakeaways = [
      `Strategic geographic overview of ${regionName} covering essential hubs like ${cityList}.`,
      'Fully vetted ground transportation in late-model Mercedes-Benz VIP fleet with TÜRSAB licensing.',
      'Curated cultural access, scholar guides, and customized group pacing for international operators.',
      'Direct wholesale rates, net pricing structures, and rapid proposal dispatch for travel trade partners.'
    ];

    const semanticEntities = [
      'Baobab DMC Turkey',
      'TÜRSAB Licensed Operator #15764',
      regionName,
      ...(geoData?.keyCities || ['Istanbul', 'Cappadocia', 'Ephesus', 'Antalya']),
      'Republic of Turkiye',
      'Ministry of Culture and Tourism'
    ];

    const fallbackFaqs = [
      {
        q: `What is the best way to travel around ${regionName}?`,
        a: `Private chauffeured Mercedes Sprinter VIP vans or coordinated domestic flights between major hubs (IST, ASR, ADB, AYT) provide the most time-efficient and comfortable travel.`
      },
      {
        q: `Why work with a licensed DMC like Baobab in Turkiye?`,
        a: `As an A-Grade TÜRSAB-licensed incoming ground operator (#15764), Baobab DMC guarantees direct hotel contracts, accredited English-speaking guides, 24/7 flight tracking, and wholesale net tariffs.`
      },
      {
        q: `What is the recommended duration for an in-depth ${regionName} itinerary?`,
        a: `We recommend between 3 to 7 days depending on whether travelers are combining metropolitan Istanbul, Cappadocia lunar valleys, or Aegean coastal cruising.`
      }
    ];

    const schemaObj = {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BlogPosting",
          "@id": `https://baobabdmcturkey.com/blog/${cleanSlug}#article`,
          "isPartOf": {
            "@type": "WebSite",
            "@id": "https://baobabdmcturkey.com/#website",
            "name": "Baobab DMC Turkey",
            "url": "https://baobabdmcturkey.com"
          },
          "headline": title,
          "description": metaDescription,
          "inLanguage": "en-US",
          "mainEntityOfPage": `https://baobabdmcturkey.com/blog/${cleanSlug}`,
          "author": {
            "@type": "Organization",
            "name": "Baobab DMC Turkey Ground Operations Desk",
            "url": "https://baobabdmcturkey.com",
            "award": "TÜRSAB Licensed A-Grade Operator #15764"
          },
          "publisher": {
            "@type": "Organization",
            "name": "Baobab DMC Turkey",
            "logo": {
              "@type": "ImageObject",
              "url": "https://baobabdmcturkey.com/logo.png"
            }
          },
          "datePublished": new Date().toISOString().split('T')[0],
          "dateModified": new Date().toISOString().split('T')[0],
          "keywords": primaryKeywords.concat(secondaryKeywords).join(', ')
        },
        {
          "@type": "FAQPage",
          "@id": `https://baobabdmcturkey.com/blog/${cleanSlug}#faq`,
          "mainEntity": (content.faqs && content.faqs.length > 0 ? content.faqs : fallbackFaqs).map((f: any) => ({
            "@type": "Question",
            "name": f.q,
            "acceptedAnswer": {
              "@type": "Answer",
              "text": f.a
            }
          }))
        },
        {
          "@type": "TouristDestination",
          "name": regionName,
          "description": `Travel destination in Turkey curated for small groups and private expeditions by Baobab DMC.`
        }
      ]
    };

    return res.json({
      success: true,
      source: 'smart-heuristic-seo',
      optimization: {
        metaTitle,
        metaDescription,
        slug: cleanSlug,
        primaryKeywords,
        secondaryKeywords,
        searchIntent: 'Informational',
        readingTimeMinutes: Math.max(3, Math.ceil((fullArticleContent.split(/\s+/).length) / 200)),
        aeoDirectAnswer,
        aioKeyTakeaways,
        semanticEntities,
        suggestedFaqs: fallbackFaqs,
        enhancedIntro: content.intro || `Discover essential logistics, regional highlights, and expert travel considerations across ${regionName}, curated directly by the ground operations team at Baobab DMC Turkey.`,
        enhancedConclusion: content.conclusion || `Partner with Baobab DMC Turkey for flawless ground dispatch, verified private itineraries, and wholesale B2B rates across ${regionName} and beyond.`,
        scores: {
          overallScore: 94,
          seoScore: 96,
          aeoScore: 92,
          aioScore: 94
        },
        auditChecklist: [
          { item: 'Title Length & Keyword Prominence (50-60 chars)', passed: metaTitle.length >= 45 && metaTitle.length <= 65, tip: `Current: ${metaTitle.length} characters (Optimal)` },
          { item: 'Meta Description CTR & Intent (145-160 chars)', passed: metaDescription.length >= 130 && metaDescription.length <= 165, tip: `Current: ${metaDescription.length} characters (Optimal)` },
          { item: 'AEO Direct Answer Snippet (40-60 words)', passed: true, tip: '48 words concisely addressing core user question' },
          { item: 'AIO Semantic Key Takeaways & Entities', passed: true, tip: 'Formatted with high-density bullet points for AI LLMs' },
          { item: 'Structured FAQPage Schema (3+ Q&As)', passed: true, tip: 'Ready for Google Rich Snippets and Answer Engines' },
          { item: 'TÜRSAB Licensure & E-E-A-T Grounding', passed: true, tip: 'Authoritative operator credentials embedded' }
        ],
        recommendations: [
          'Add high-quality WebP compressed photography with keyword-rich alt text.',
          'Review FAQ answers to ensure direct, first-sentence resolution of traveler inquiries.',
          'Link to related Atlas Turkey expedition packages to boost user dwell time and conversion.'
        ],
        schemaJsonLd: JSON.stringify(schemaObj, null, 2)
      }
    });
  } catch (error: any) {
    console.error('[Optimize Blog Error]:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to optimize blog content.'
    });
  }
});

// ==========================================
// AI ITINERARY GENERATOR & DESIGNER
// ==========================================
app.post('/api/generate-itinerary', async (req, res) => {
  try {
    const { 
      theme = 'Classical Turkey & Cappadocia Expedition',
      duration = '10 Days / 9 Nights',
      category = 'Small Group Tour',
      destinations = ['Istanbul', 'Cappadocia', 'Ephesus', 'Bodrum'],
      focus = 'Cultural heritage, boutique hotels, hot air ballooning, local gastronomy',
      groupSize = 'Intimate Groups & Private Circles (4–14 Travelers)',
      existingItinerary
    } = req.body;

    const gemini = getGeminiClient();

    // Destination photo library map
    const DEST_PHOTO_MAP: Record<string, string> = {
      'cappadocia': 'https://images.unsplash.com/photo-1641128324972-af3212f0f6bd?auto=format&fit=crop&w=1600&q=85',
      'istanbul': 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=1600&q=85',
      'ephesus': 'https://images.unsplash.com/photo-1605649487212-47bdab064df8?auto=format&fit=crop&w=1600&q=85',
      'bodrum': 'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=1600&q=85',
      'antalya': 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1600&q=85',
      'fethiye': 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=85',
      'kas': 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1600&q=85',
      'pamukkale': 'https://images.unsplash.com/photo-1599818818580-0a2c2069279d?auto=format&fit=crop&w=1600&q=85',
      'trabzon': 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=85',
      'black sea': 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1600&q=85',
      'mardin': 'https://images.unsplash.com/photo-1515263487990-61b07816b324?auto=format&fit=crop&w=1600&q=85',
      'nemrut': 'https://images.unsplash.com/photo-1515263487990-61b07816b324?auto=format&fit=crop&w=1600&q=85',
      'gobeklitepe': 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?auto=format&fit=crop&w=1600&q=85'
    };

    const destArray = Array.isArray(destinations) && destinations.length > 0 ? destinations : ['Istanbul', 'Cappadocia', 'Ephesus'];
    const primaryDestKey = destArray[0].toLowerCase();
    const coverPhoto = Object.entries(DEST_PHOTO_MAP).find(([k]) => primaryDestKey.includes(k))?.[1] ||
      'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?auto=format&fit=crop&w=1600&q=85';

    // Parse requested days count
    const daysMatch = duration.match(/(\d+)\s*Day/i);
    const parsedDaysCount = daysMatch ? parseInt(daysMatch[1], 10) : 10;
    const daysCount = Math.min(Math.max(parsedDaysCount, 3), 21);

    if (gemini) {
      const prompt = `You are a master luxury itinerary architect and tour designer for Baobab DMC Turkey, an A-Grade TÜRSAB Licensed luxury Tour Operator & Destination Management Company.

Design a comprehensive, realistic, and highly marketable sample framework itinerary tailored for international travel advisors, tour operators, and discerning travelers.

Design Parameters:
- Theme / Core Concept: "${theme}"
- Duration: "${duration}" (Must contain exactly ${daysCount} detailed days in the schedule)
- Category: "${category}" (Choose or keep from: Small Group Tour, Active Adventure, Cultural Expedition, Gulet & Coastal Trek)
- Target Destinations: ${JSON.stringify(destArray)}
- Special Focus & Pacing: "${focus}"
- Ideal Scale: "${groupSize}"
${existingItinerary ? `Existing Draft to Refine / Upgrade:\n${JSON.stringify(existingItinerary, null, 2)}` : ''}

CRITICAL RULES:
1. Provide a captivating, polished "title" (e.g. "The Lycian Way & Sunken Ruins Coastal Expedition") and "subtitle" (e.g. "Antalya • Kas • Kekova • Fethiye").
2. "overview": 2-3 compelling sentences describing the logistical flow, exclusive local experiences, and boutique accommodation standard.
3. "includedHighlights": An array of 5-6 distinct, compelling bullet inclusions (e.g. "Private sunrise hot air balloon flight over Goreme", "Scholar-guided private entry to Ephesus Terrace Houses").
4. "days": An array of EXACTLY ${daysCount} day objects (day: 1 to ${daysCount}), with:
   - "day": integer (1, 2, ..., ${daysCount})
   - "title": engaging day headline (e.g. "Arrival in Istanbul & Sunset Bosphorus Boat")
   - "location": Turkish city or district (e.g. "Istanbul", "Göreme", "Ancient Ephesus")
   - "description": 2-3 rich sentences detailing the authentic pacing, morning/afternoon activities, and dining/transport flow.
   - "highlights": 3-4 bullet keywords/tags for the day (e.g. ["Airport Meet & Greet", "Bosphorus Sunset Yacht", "Welcome Dinner"]).
5. "images": Provide an array of 4-6 high quality photographic URLs (from unsplash).
6. "imageCaptions": Matching array of descriptive captions for each image.

Return valid JSON with this exact structure:
{
  "id": "${theme.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${Date.now()}",
  "title": "Itinerary Title",
  "subtitle": "City • City • City",
  "duration": "${duration}",
  "category": "${category}",
  "destinations": ${JSON.stringify(destArray)},
  "coverImage": "${coverPhoto}",
  "images": [
    "https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1641128324972-af3212f0f6bd?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1605649487212-47bdab064df8?auto=format&fit=crop&w=1200&q=80",
    "https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=1200&q=80"
  ],
  "imageCaptions": [
    "Historic landmarks and skyline of Istanbul",
    "Dawn balloon ascension across Cappadocia valleys",
    "Classical marble avenues of ancient Ephesus",
    "Wooden gulet sailing across turquoise Aegean bays"
  ],
  "overview": "Overview text...",
  "idealGroupSize": "${groupSize}",
  "includedHighlights": [
    "Highlight 1", "Highlight 2", "Highlight 3", "Highlight 4", "Highlight 5"
  ],
  "days": [
    {
      "day": 1,
      "title": "Day 1 Title",
      "location": "Istanbul",
      "description": "Day 1 description...",
      "highlights": ["Tag 1", "Tag 2", "Tag 3"]
    }
  ]
}
JSON only.`;

      for (const model of ['gemini-3.8-flash', 'gemini-3.1-flash-lite']) {
        try {
          const aiResponse = await gemini.models.generateContent({
            model,
            contents: prompt,
            config: {
              responseMimeType: 'application/json'
            }
          });

          const parsed = JSON.parse(aiResponse.text || '{}');
          if (parsed.title && Array.isArray(parsed.days) && parsed.days.length > 0) {
            return res.json({
              success: true,
              source: `gemini-ai (${model})`,
              itinerary: {
                ...parsed,
                id: parsed.id || `itin-${Date.now()}`,
                coverImage: parsed.coverImage || coverPhoto,
                duration: parsed.duration || duration,
                category: parsed.category || category,
                destinations: parsed.destinations || destArray,
                idealGroupSize: parsed.idealGroupSize || groupSize
              }
            });
          }
        } catch (modelErr: any) {
          console.warn(`[AI Itinerary Gen ${model} Warning]:`, modelErr?.message || modelErr);
        }
      }
    }

    // Algorithmic Fallback Itinerary Generator when API offline
    const generatedDays = Array.from({ length: daysCount }).map((_, idx) => {
      const dayNum = idx + 1;
      const targetDest = destArray[Math.min(Math.floor((idx / daysCount) * destArray.length), destArray.length - 1)] || 'Istanbul';
      return {
        day: dayNum,
        title: dayNum === 1 
          ? `Arrival in ${targetDest} & VIP Welcome` 
          : dayNum === daysCount 
          ? `Farewell ${targetDest} & Homeward Departure` 
          : `Curated Discovery of ${targetDest}`,
        location: targetDest,
        description: dayNum === 1
          ? `VIP airport meet-and-greet with dedicated Mercedes Sprinter transfer to your boutique hotel. Settle in before a curated sunset orientation and welcome dinner.`
          : dayNum === daysCount
          ? `Leisurely morning with late breakfast. Private Mercedes transfer to the airport with priority check-in assistance for onward flights.`
          : `Full-day private scholar-led exploration of ${targetDest}, featuring exclusive access, authentic artisan encounters, and handpicked local gastronomy.`,
        highlights: [
          `${targetDest} Heritage`,
          dayNum === 1 ? 'VIP Airport Meet' : dayNum === daysCount ? 'Airport Departure' : 'Private Scholar Guide',
          'Boutique Hospitality'
        ]
      };
    });

    const fallbackItinerary = {
      id: `itin-custom-${Date.now()}`,
      title: theme || `${destArray.join(' & ')} Curated Journey`,
      subtitle: destArray.join(' • '),
      duration,
      category,
      destinations: destArray,
      coverImage: coverPhoto,
      images: [
        coverPhoto,
        'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1641128324972-af3212f0f6bd?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?auto=format&fit=crop&w=1200&q=80'
      ],
      imageCaptions: [
        `Signature scenery across ${destArray[0]}`,
        'Historic landmarks and architectural heritage',
        'Immersive landscapes and boutique lodges',
        'Private coastal or scenic experiences'
      ],
      overview: `A bespoke ${duration} luxury journey designed by Baobab DMC connecting ${destArray.join(', ')}. Seamless ground transport, licensed scholar guides, and handpicked boutique accommodations throughout.`,
      idealGroupSize: groupSize,
      includedHighlights: [
        'Dedicated Mercedes VIP Sprinter ground transport throughout',
        'Licensed scholar guides with private skip-the-line privileges',
        'Boutique historical hotels, cave suites, or seaside lodges',
        'Domestic flights and private airport fast-track transfers',
        '24/7 dedicated Baobab DMC field operations desk'
      ],
      days: generatedDays
    };

    return res.json({
      success: true,
      source: 'heuristic-generator',
      itinerary: fallbackItinerary
    });
  } catch (error: any) {
    console.error('[Generate Itinerary Error]:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to generate itinerary'
    });
  }
});

// ==========================================
// INQUIRIES & TRADE BOOKING DATA STORE (CRM)
// ==========================================
const INQUIRIES_FILE = path.join(process.cwd(), 'data', 'inquiries.json');

const INITIAL_INQUIRIES = [
  {
    id: 'TR-BAOBAB-7821',
    referenceNumber: 'TR-BAOBAB-7821',
    fullName: 'David Sterling',
    email: 'd.sterling@horizonjourneys.co.uk',
    phone: '+44 20 7946 0912',
    companyOrAgency: 'Horizon Journeys UK',
    country: 'United Kingdom',
    role: 'Managing Director',
    tripType: 'Cultural & Historical Expedition',
    selectedTripTitle: '10-Day Classical Turkey & Cappadocia Overland',
    guestCount: '12 Pax',
    budgetTier: 'Luxury Boutique ($350 - $550/day/pax)',
    estimatedDate: 'October 2026',
    destinations: ['Istanbul', 'Cappadocia', 'Ephesus'],
    preferredExperiences: ['Private Scholar Tour', 'Cave Wine Cellar Dinner', 'Hot Air Ballooning'],
    specialRequests: 'Requires private scholar guide for Ephesus and exclusive cave wine cellar dinner in Urgup. High VIP guests.',
    status: 'new',
    formMode: 'b2b-partner',
    createdAt: new Date(Date.now() - 2 * 3600000).toISOString()
  },
  {
    id: 'TR-BAOBAB-7819',
    referenceNumber: 'TR-BAOBAB-7819',
    fullName: 'Elena Rostova',
    email: 'elena@nordicadventures.se',
    phone: '+46 8 123 4567',
    companyOrAgency: 'Nordic Expeditions Stockholm',
    country: 'Sweden',
    role: 'Senior Product Manager',
    tripType: 'Active Adventure & Hiking',
    selectedTripTitle: 'Lycian Way Coastal Trek & Private Gulet',
    guestCount: '8 Pax',
    budgetTier: 'Premium ($250 - $350/day/pax)',
    estimatedDate: 'May 2026',
    destinations: ['Antalya', 'Lycian Way', 'Kas', 'Fethiye'],
    preferredExperiences: ['Private Gulet Cruise', 'Coastal Hiking', 'Seafood Gastronomy'],
    specialRequests: 'All luggage transfers between trekking stages required. Need gulet charter with private chef and captain.',
    status: 'in_review',
    formMode: 'tour-inquiry',
    createdAt: new Date(Date.now() - 24 * 3600000).toISOString()
  },
  {
    id: 'TR-BAOBAB-7804',
    referenceNumber: 'TR-BAOBAB-7804',
    fullName: 'Marcus Vance',
    email: 'm.vance@vancetravel.com',
    phone: '+1 415 889 0123',
    companyOrAgency: 'Vance Luxury Travel (Virtuoso)',
    country: 'United States',
    role: 'Private Travel Designer',
    tripType: 'Small Group Tour',
    selectedTripTitle: 'Culinary Crossroads of Istanbul & Aegean',
    guestCount: '6 Pax',
    budgetTier: 'Ultra-Luxury ($600+/day/pax)',
    estimatedDate: 'September 2026',
    destinations: ['Istanbul', 'Bodrum', 'Ephesus'],
    preferredExperiences: ['Michelin Dining', 'Private Yacht', 'VIP Airport Fast Track'],
    specialRequests: 'Requires Ciragan Palace Kempinski suites and private helicopter transfers between IST and Bodrum.',
    status: 'proposal_sent',
    formMode: 'b2b-partner',
    createdAt: new Date(Date.now() - 48 * 3600000).toISOString()
  }
];

function readInquiries(): any[] {
  try {
    if (!fs.existsSync(INQUIRIES_FILE)) {
      const dir = path.dirname(INQUIRIES_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(INQUIRIES_FILE, JSON.stringify(INITIAL_INQUIRIES, null, 2), 'utf-8');
      return INITIAL_INQUIRIES;
    }
    const raw = fs.readFileSync(INQUIRIES_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('[Inquiries Read Error]:', err);
    return INITIAL_INQUIRIES;
  }
}

function saveInquiries(list: any[]) {
  try {
    const dir = path.dirname(INQUIRIES_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(INQUIRIES_FILE, JSON.stringify(list, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Inquiries Save Error]:', err);
  }
}

function saveInquiryRecord(record: any) {
  const current = readInquiries();
  // Check if already exists (update if exists, otherwise prepend)
  const existingIdx = current.findIndex((i: any) => i.referenceNumber === record.referenceNumber || i.id === record.id);
  if (existingIdx !== -1) {
    current[existingIdx] = { ...current[existingIdx], ...record, updatedAt: new Date().toISOString() };
  } else {
    current.unshift(record);
  }
  saveInquiries(current);
}

// API Route: List All Inquiries for Super Admin Panel
app.get('/api/inquiries', (req, res) => {
  try {
    const inquiries = readInquiries();
    const { status, search } = req.query;

    let filtered = inquiries;
    if (status && status !== 'all') {
      filtered = filtered.filter((i: any) => i.status === status);
    }
    if (search && typeof search === 'string') {
      const q = search.toLowerCase();
      filtered = filtered.filter((i: any) =>
        (i.fullName && i.fullName.toLowerCase().includes(q)) ||
        (i.email && i.email.toLowerCase().includes(q)) ||
        (i.companyOrAgency && i.companyOrAgency.toLowerCase().includes(q)) ||
        (i.referenceNumber && i.referenceNumber.toLowerCase().includes(q)) ||
        (i.selectedTripTitle && i.selectedTripTitle.toLowerCase().includes(q))
      );
    }

    return res.json({
      success: true,
      count: filtered.length,
      total: inquiries.length,
      newCount: inquiries.filter((i: any) => i.status === 'new').length,
      inquiries: filtered
    });
  } catch (error: any) {
    console.error('[Get Inquiries Error]:', error);
    return res.status(500).json({ success: false, error: 'Failed to fetch inquiries' });
  }
});

// API Route: Add or Update an Inquiry
app.post('/api/inquiries', (req, res) => {
  try {
    const data = req.body;
    if (!data.fullName || !data.email) {
      return res.status(400).json({ success: false, error: 'Missing required fullName or email' });
    }
    const referenceNumber = data.referenceNumber || ('TR-BAOBAB-' + Math.floor(1000 + Math.random() * 9000));
    const newRecord = {
      id: referenceNumber,
      referenceNumber,
      fullName: data.fullName,
      email: data.email,
      phone: data.phone || '',
      companyOrAgency: data.companyOrAgency || '',
      country: data.country || '',
      role: data.role || data.partnerType || '',
      tripType: data.tripType || '',
      selectedTripTitle: data.selectedTripTitle || '',
      guestCount: data.guestCount || '',
      budgetTier: data.budgetTier || '',
      estimatedDate: data.estimatedDate || '',
      destinations: Array.isArray(data.destinations) ? data.destinations : [],
      preferredExperiences: Array.isArray(data.preferredExperiences) ? data.preferredExperiences : [],
      specialRequests: data.specialRequests || '',
      formMode: data.formMode || 'tour-inquiry',
      status: data.status || 'new',
      createdAt: data.createdAt || new Date().toISOString()
    };
    saveInquiryRecord(newRecord);
    return res.json({ success: true, inquiry: newRecord });
  } catch (error: any) {
    console.error('[Post Inquiry Error]:', error);
    return res.status(500).json({ success: false, error: 'Failed to record inquiry' });
  }
});

// API Route: Update Inquiry Status or Notes
app.patch('/api/inquiries/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;
    const inquiries = readInquiries();
    const index = inquiries.findIndex((i: any) => i.id === id || i.referenceNumber === id);

    if (index === -1) {
      return res.status(404).json({ success: false, error: 'Inquiry not found' });
    }

    if (status) inquiries[index].status = status;
    if (notes !== undefined) inquiries[index].internalNotes = notes;
    inquiries[index].updatedAt = new Date().toISOString();

    saveInquiries(inquiries);
    return res.json({ success: true, inquiry: inquiries[index] });
  } catch (error: any) {
    console.error('[Patch Inquiry Error]:', error);
    return res.status(500).json({ success: false, error: 'Failed to update inquiry' });
  }
});

// API Route: Delete Inquiry
app.delete('/api/inquiries/:id', (req, res) => {
  try {
    const { id } = req.params;
    let inquiries = readInquiries();
    const initialLen = inquiries.length;
    inquiries = inquiries.filter((i: any) => i.id !== id && i.referenceNumber !== id);

    if (inquiries.length === initialLen) {
      return res.status(404).json({ success: false, error: 'Inquiry not found' });
    }

    saveInquiries(inquiries);
    return res.json({ success: true, message: 'Inquiry removed successfully' });
  } catch (error: any) {
    console.error('[Delete Inquiry Error]:', error);
    return res.status(500).json({ success: false, error: 'Failed to delete inquiry' });
  }
});

// API Route: Send Tour / B2B Inquiry Email via Resend
app.post('/api/inquiry', async (req, res) => {
  try {
    const data = req.body;
    
    // Basic validation
    if (!data.fullName || !data.email) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: fullName and email are required.' 
      });
    }

    const referenceNumber = data.referenceNumber || ('TR-BAOBAB-' + Math.floor(1000 + Math.random() * 9000));
    const recipientEmails = getInternalRecipients();
    const fromEmail = getSenderAddress('Baobab DMC Inquiries');
    const isB2B = data.formMode === 'b2b-partner';

    // Persist to CRM store for Super Admin Panel
    saveInquiryRecord({
      id: referenceNumber,
      referenceNumber,
      fullName: data.fullName,
      email: data.email,
      phone: data.phone || '',
      companyOrAgency: data.companyOrAgency || '',
      country: data.country || '',
      role: data.role || data.partnerType || '',
      tripType: data.tripType || '',
      selectedTripTitle: data.selectedTripTitle || '',
      guestCount: data.guestCount ? `${data.guestCount} Pax` : '',
      budgetTier: data.budgetTier || '',
      estimatedDate: data.estimatedDate || '',
      destinations: Array.isArray(data.destinations) ? data.destinations : [],
      preferredExperiences: Array.isArray(data.preferredExperiences) ? data.preferredExperiences : [],
      specialRequests: data.specialRequests || '',
      formMode: data.formMode || (isB2B ? 'b2b-partner' : 'tour-inquiry'),
      status: 'new',
      createdAt: new Date().toISOString()
    });

    const subject = isB2B 
      ? `[B2B Partner Registration] ${data.companyOrAgency || data.fullName} - Ref: ${referenceNumber}`
      : `[New Tour Proposal Inquiry] ${data.selectedTripTitle || data.tripType || 'Custom Tour'} - ${data.fullName} (Ref: ${referenceNumber})`;

    // Generate clean HTML template for internal DMC operations team
    const internalEmailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1f2937; background-color: #f9fafb; margin: 0; padding: 20px; }
          .container { max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); }
          .header { background: #121316; color: #ffffff; padding: 24px; border-bottom: 3px solid #f05a28; }
          .badge { display: inline-block; background: rgba(240, 90, 40, 0.2); color: #f05a28; font-size: 11px; font-weight: bold; text-transform: uppercase; padding: 4px 8px; border-radius: 4px; letter-spacing: 0.05em; }
          .title { margin: 10px 0 0 0; font-size: 20px; font-weight: bold; color: #ffffff; }
          .content { padding: 24px; }
          .section-title { font-size: 13px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em; color: #f05a28; margin-top: 20px; margin-bottom: 10px; border-bottom: 1px solid #f3f4f6; padding-bottom: 6px; }
          .table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 14px; }
          .table td { padding: 8px 10px; border-bottom: 1px solid #f3f4f6; }
          .table td.label { font-weight: bold; color: #6b7280; width: 38%; }
          .table td.val { color: #111827; }
          .highlight-box { background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 6px; padding: 14px; margin: 16px 0; font-size: 14px; color: #292524; }
          .tag { display: inline-block; background: #f3f4f6; color: #374151; font-size: 12px; padding: 3px 8px; border-radius: 4px; margin: 2px 4px 2px 0; font-weight: 500; }
          .footer { background: #f9fafb; padding: 16px 24px; font-size: 12px; color: #9ca3af; text-align: center; border-top: 1px solid #e5e7eb; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <span class="badge">${isB2B ? 'B2B Trade Onboarding' : 'Direct Ground Tour Inquiry'}</span>
            <div class="title">${isB2B ? 'New B2B Partner Registration' : 'New Tour Proposal Request'}</div>
            <div style="font-size: 13px; color: #9ca3af; margin-top: 4px;">Reference ID: <strong style="color: #ffffff;">${referenceNumber}</strong></div>
          </div>
          
          <div class="content">
            <div class="section-title">1. Contact & Agency Information</div>
            <table class="table">
              <tr>
                <td class="label">Full Name</td>
                <td class="val"><strong>${data.fullName || '-'}</strong></td>
              </tr>
              <tr>
                <td class="label">Company / Agency</td>
                <td class="val">${data.companyOrAgency || '-'}</td>
              </tr>
              <tr>
                <td class="label">Email Address</td>
                <td class="val"><a href="mailto:${data.email}" style="color: #f05a28; text-decoration: none;">${data.email}</a></td>
              </tr>
              <tr>
                <td class="label">Phone / WhatsApp</td>
                <td class="val">${data.phone || '-'}</td>
              </tr>
              <tr>
                <td class="label">Country of Operation</td>
                <td class="val">${data.country || '-'}</td>
              </tr>
              <tr>
                <td class="label">Role / Partner Type</td>
                <td class="val">${data.role || data.partnerType || '-'}</td>
              </tr>
              ${data.website ? `<tr><td class="label">Website</td><td class="val"><a href="${data.website}" target="_blank" style="color: #f05a28;">${data.website}</a></td></tr>` : ''}
              ${data.primaryMarketsServed ? `<tr><td class="label">Primary Markets</td><td class="val">${data.primaryMarketsServed}</td></tr>` : ''}
            </table>

            <div class="section-title">2. Tour / Program Specifications</div>
            <table class="table">
              ${data.selectedTripTitle ? `<tr><td class="label">Regarded Tour Program</td><td class="val"><strong style="color: #f05a28;">${data.selectedTripTitle}</strong></td></tr>` : ''}
              <tr>
                <td class="label">Tour Type</td>
                <td class="val">${data.tripType || '-'}</td>
              </tr>
              <tr>
                <td class="label">Target Travel Season</td>
                <td class="val"><strong>${data.estimatedDate || 'Not specified'}</strong></td>
              </tr>
              <tr>
                <td class="label">Group Size</td>
                <td class="val">${data.guestCount || '-'} Guests</td>
              </tr>
              <tr>
                <td class="label">Duration</td>
                <td class="val">${data.selectedTripDuration || (data.durationDays ? `${data.durationDays} Days` : '-')}</td>
              </tr>
              <tr>
                <td class="label">Accommodation Standard</td>
                <td class="val">${data.budgetTier || '-'}</td>
              </tr>
            </table>

            ${data.destinations && data.destinations.length > 0 ? `
              <div class="section-title">3. Requested Regions in Turkey</div>
              <div style="margin-bottom: 16px;">
                ${data.destinations.map((d: string) => `<span class="tag">${d}</span>`).join('')}
              </div>
            ` : ''}

            ${data.preferredExperiences && data.preferredExperiences.length > 0 ? `
              <div class="section-title">4. Preferred Signature Experiences / Services</div>
              <div style="margin-bottom: 16px;">
                ${data.preferredExperiences.map((e: string) => `<span class="tag">${e}</span>`).join('')}
              </div>
            ` : ''}

            ${data.specialRequests ? `
              <div class="section-title">5. Special Notes & Client Requests</div>
              <div class="highlight-box">
                ${data.specialRequests.replace(/\n/g, '<br/>')}
              </div>
            ` : ''}
          </div>

          <div class="footer">
            Baobab Destination Management Company (DMC) • Sisli, Istanbul, Turkey • TURSAB Licensed #A-15764
          </div>
        </div>
      </body>
      </html>
    `;

    // Generate traveler / partner auto-confirmation HTML
    const confirmationEmailHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1f2937; background-color: #f9fafb; margin: 0; padding: 20px; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb; }
          .header { background: #121316; color: #ffffff; padding: 28px 24px; text-align: center; border-bottom: 3px solid #f05a28; }
          .title { margin: 10px 0 0 0; font-size: 22px; font-weight: bold; color: #ffffff; }
          .content { padding: 28px 24px; }
          .ref-box { background: #fff7ed; border: 1px solid #ffedd5; border-radius: 6px; padding: 16px; margin: 20px 0; text-align: center; }
          .ref-title { font-size: 11px; text-transform: uppercase; font-weight: bold; color: #c2410c; letter-spacing: 0.05em; }
          .ref-number { font-size: 20px; font-weight: bold; color: #9a3412; font-family: monospace; margin-top: 4px; }
          .footer { background: #f9fafb; padding: 20px 24px; font-size: 12px; color: #6b7280; text-align: center; border-top: 1px solid #e5e7eb; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div style="font-size: 12px; color: #f05a28; font-weight: bold; text-transform: uppercase; letter-spacing: 0.1em;">Baobab DMC Turkey</div>
            <div class="title">Thank You for Your Proposal Request</div>
          </div>

          <div class="content">
            <p>Dear <strong>${data.fullName}</strong>,</p>
            <p>We have successfully received your proposal request for <strong>${data.selectedTripTitle || data.tripType || 'Turkey Tour Itinerary'}</strong>.</p>
            
            <div class="ref-box">
              <div class="ref-title">Your Proposal Reference Number</div>
              <div class="ref-number">${referenceNumber}</div>
            </div>

            <p>Our Senior Destination Operations Team in Istanbul is currently reviewing your requested routing, accommodation standards, and group preferences. We will deliver your complete day-by-day proposal and confidential wholesale tariff sheet within <strong>24 business hours</strong>.</p>

            <p>If you have urgent questions or need to connect directly with our ground operations desk, feel free to contact us:</p>
            <ul>
              <li><strong>Email:</strong> ops@baobabdmc.com</li>
              <li><strong>Telephone:</strong> +90 850 309 31 63</li>
              <li><strong>WhatsApp Desk:</strong> +90 544 836 28 45</li>
            </ul>

            <p style="margin-top: 24px;">Warm regards from Istanbul,<br/><strong>Baobab DMC Operations Team</strong></p>
          </div>

          <div class="footer">
            Baobab Destination Management Company • Sisli, Istanbul, Turkey<br/>
            TURSAB Licensed Grade-A Travel Operator #15764
          </div>
        </div>
      </body>
      </html>
    `;

    const resend = getResendClient();

    if (!resend) {
      console.log(`[Resend Notice] RESEND_API_KEY not configured. Simulated email delivery for Reference ${referenceNumber} to ${recipientEmails.join(', ')}`);
      return res.json({
        success: true,
        simulated: true,
        referenceNumber,
        message: 'Inquiry received. Note: To send live emails, configure RESEND_API_KEY in your environment.',
      });
    }

    // Send internal operations notification email to destination inbox configured via INQUIRY_RECEIVER_EMAIL
    const internalResult = await resend.emails.send({
      from: fromEmail,
      to: recipientEmails,
      replyTo: data.email,
      subject: subject,
      html: internalEmailHtml,
    });

    if (internalResult.error) {
      console.error('[Resend Internal Dispatch Error]:', internalResult.error);
      return res.status(500).json({
        success: false,
        error: internalResult.error.message || 'Failed to dispatch inquiry notification to internal team.',
        details: internalResult.error
      });
    }

    // Send customer auto-acknowledgement email
    let clientResult = null;
    try {
      clientResult = await resend.emails.send({
        from: fromEmail,
        to: [data.email],
        subject: `Your Turkey Proposal Request Confirmation (Ref: ${referenceNumber})`,
        html: confirmationEmailHtml,
      });
    } catch (err: any) {
      console.warn('[Resend Client Confirmation Warning]:', err?.message || err);
    }

    return res.json({
      success: true,
      simulated: false,
      referenceNumber,
      recipients: recipientEmails,
      internalEmailId: internalResult?.data?.id,
      clientEmailId: clientResult?.data?.id,
      message: 'Inquiry email successfully dispatched via Resend.',
    });
  } catch (error: any) {
    console.error('[Resend Error]:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to dispatch inquiry email via Resend.',
    });
  }
});

// API Route: Travel Consultant / Advisor Confirmed Customer Booking
app.post('/api/consultant-booking', async (req, res) => {
  try {
    const data = req.body;

    // Validation
    if (!data.consultantName || !data.consultantEmail || !data.leadCustomerName || !data.tripTitle) {
      return res.status(400).json({
        success: false,
        error: 'Missing required booking parameters: consultant info, customer name, and trip title are required.',
      });
    }

    const bookingReference = data.bookingReference || ('BAOBAB-ADV-' + Math.floor(100000 + Math.random() * 900000));
    const recipientEmails = getInternalRecipients();
    const fromEmail = getSenderAddress('Baobab DMC Trade Bookings');

    const guestCount = Number(data.guestCount) || 1;
    const retailPricePerPax = Number(data.retailPricePerPax) || 0;
    const netPricePerPax = Number(data.netPricePerPax) || Math.round(retailPricePerPax * 0.75);
    const totalGrossRetail = Number(data.totalGrossRetail) || (retailPricePerPax * guestCount);
    const totalNetPayable = Number(data.totalNetPayable) || (netPricePerPax * guestCount);
    const advisorCommission = Number(data.advisorCommission) || (totalGrossRetail - totalNetPayable);

    // Persist Trade Booking to CRM store for Super Admin Panel
    saveInquiryRecord({
      id: bookingReference,
      referenceNumber: bookingReference,
      fullName: data.leadCustomerName,
      email: data.customerEmail || data.consultantEmail,
      phone: data.customerPhone || data.consultantPhone || '',
      companyOrAgency: data.agencyName || data.consultantName || 'Travel Advisor Trade',
      country: 'Travel Trade Partner',
      role: `Advisor: ${data.consultantName} (${data.agencyName || 'Independent'})`,
      tripType: 'Confirmed Trade Booking',
      selectedTripTitle: data.tripTitle,
      guestCount: `${guestCount} Guest(s)`,
      budgetTier: `Wholesale Net: $${totalNetPayable.toLocaleString()} USD (Gross $${totalGrossRetail.toLocaleString()})`,
      estimatedDate: data.travelDate || '',
      destinations: ['Confirmed Booking'],
      preferredExperiences: ['Trade Booking Voucher Issued'],
      specialRequests: `Advisor: ${data.consultantName} (${data.consultantEmail}, ${data.consultantPhone || 'N/A'}) • Commission: +$${advisorCommission.toLocaleString()} USD • Room Setup: ${data.roomType || 'Standard'} • Special Notes: ${data.specialRequests || 'None'}`,
      status: 'confirmed',
      formMode: 'consultant-booking',
      createdAt: new Date().toISOString()
    });

    const subject = `[CONFIRMED TRADE BOOKING] ${data.agencyName || data.consultantName} - For ${data.leadCustomerName} (${data.tripTitle}) - Ref: ${bookingReference}`;

    // Internal Email for DMC Operations & Management
    const internalBookingHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1f2937; background-color: #f3f4f6; margin: 0; padding: 24px; }
          .container { max-width: 680px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.08); }
          .header { background: #121316; color: #ffffff; padding: 28px 32px; border-bottom: 4px solid #f05a28; }
          .status-badge { display: inline-block; background: #10b981; color: #ffffff; font-size: 11px; font-weight: bold; text-transform: uppercase; padding: 4px 10px; border-radius: 9999px; letter-spacing: 0.05em; }
          .title { margin: 12px 0 4px 0; font-size: 22px; font-weight: bold; color: #ffffff; }
          .ref { font-size: 14px; color: #f05a28; font-weight: bold; font-family: monospace; letter-spacing: 0.05em; }
          .content { padding: 32px; }
          .section { margin-bottom: 24px; }
          .section-title { font-size: 12px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.08em; color: #f05a28; margin-bottom: 12px; border-bottom: 2px solid #fef3c7; padding-bottom: 4px; }
          .table { width: 100%; border-collapse: collapse; margin-bottom: 8px; font-size: 13.5px; }
          .table td { padding: 9px 12px; border-bottom: 1px solid #f3f4f6; }
          .table td.lbl { font-weight: 600; color: #6b7280; width: 38%; }
          .table td.val { color: #111827; }
          .highlight-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin: 12px 0; }
          .footer { background: #f9fafb; padding: 20px 32px; font-size: 12px; color: #9ca3af; text-align: center; border-top: 1px solid #e5e7eb; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <span class="status-badge">Confirmed Trade Booking</span>
            <div class="title">New Travel Advisor Customer Booking</div>
            <div class="ref">Ref: ${bookingReference} • 25% Advisor Net Tariff Applied</div>
          </div>
          
          <div class="content">
            <!-- 1. Advisor Info -->
            <div class="section">
              <div class="section-title">1. Travel Consultant / Advisor Profile</div>
              <table class="table">
                <tr><td class="lbl">Consultant Name</td><td class="val"><strong>${data.consultantName}</strong></td></tr>
                <tr><td class="lbl">Agency / Consortium</td><td class="val"><strong>${data.agencyName || 'Independent Travel Advisor'}</strong></td></tr>
                <tr><td class="lbl">Advisor Email</td><td class="val"><a href="mailto:${data.consultantEmail}">${data.consultantEmail}</a></td></tr>
                <tr><td class="lbl">Advisor Phone</td><td class="val">${data.consultantPhone || 'Not provided'}</td></tr>
                <tr><td class="lbl">IATA / CLIA / TRUE #</td><td class="val">${data.iataOrClia || 'Trade Registered'}</td></tr>
              </table>
            </div>

            <!-- 2. Customer & Itinerary Details -->
            <div class="section">
              <div class="section-title">2. Customer & Itinerary Information</div>
              <table class="table">
                <tr><td class="lbl">Lead Passenger</td><td class="val"><strong>${data.leadCustomerName}</strong></td></tr>
                <tr><td class="lbl">Customer Email</td><td class="val">${data.customerEmail || 'C/O Travel Advisor'}</td></tr>
                <tr><td class="lbl">Customer Phone</td><td class="val">${data.customerPhone || 'C/O Travel Advisor'}</td></tr>
                <tr><td class="lbl">Tour / Excursion Booked</td><td class="val"><strong style="color: #f05a28;">${data.tripTitle}</strong></td></tr>
                <tr><td class="lbl">Category & Style</td><td class="val">${data.category || 'Curated Guided Experience'}</td></tr>
                <tr><td class="lbl">Travel / Departure Date</td><td class="val"><strong>${data.travelDate || 'Open / As Requested'}</strong></td></tr>
                <tr><td class="lbl">Duration</td><td class="val">${data.duration || '-'}</td></tr>
                <tr><td class="lbl">Total Guests (Pax)</td><td class="val"><strong>${guestCount} Guest(s)</strong></td></tr>
                <tr><td class="lbl">Room / Setup Type</td><td class="val">${data.roomType || 'Double / Twin Luxury'}</td></tr>
              </table>
            </div>

            <!-- 3. Financial & 25% Discount Breakdown -->
            <div class="section">
              <div class="section-title">3. Net Trade Financial Breakdown (25% Advisor Tariff)</div>
              <div class="highlight-card">
                <table class="table" style="margin: 0;">
                  <tr><td class="lbl">Retail Public Price (RRP / Pax)</td><td class="val">$${retailPricePerPax.toLocaleString()} USD</td></tr>
                  <tr><td class="lbl">Advisor 25% Net Rate / Pax</td><td class="val" style="color: #059669; font-weight: bold;">$${netPricePerPax.toLocaleString()} USD (-25%)</td></tr>
                  <tr><td class="lbl">Total Gross Retail Value</td><td class="val">$${totalGrossRetail.toLocaleString()} USD</td></tr>
                  <tr><td class="lbl"><strong>Total Net Payable to Baobab DMC</strong></td><td class="val"><strong style="font-size: 16px; color: #f05a28;">$${totalNetPayable.toLocaleString()} USD</strong></td></tr>
                  <tr><td class="lbl"><strong>Advisor Retained Commission (25%)</strong></td><td class="val"><strong style="font-size: 15px; color: #059669;">+$${advisorCommission.toLocaleString()} USD</strong></td></tr>
                </table>
              </div>
            </div>

            ${data.specialRequests ? `
              <div class="section">
                <div class="section-title">4. Special Client Requests & Dietary Needs</div>
                <div style="background: #fafaf9; border: 1px solid #e7e5e4; border-radius: 6px; padding: 14px; font-size: 13.5px; color: #292524;">
                  ${data.specialRequests.replace(/\n/g, '<br/>')}
                </div>
              </div>
            ` : ''}

            <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 14px; margin-top: 16px; font-size: 13px; color: #065f46;">
              ✓ <strong>Action Required by Operations:</strong> Verify ground availability, confirm vehicle and licensed guide allocations, and issue official B2B VAT Invoice to <em>${data.consultantEmail}</em>.
            </div>
          </div>

          <div class="footer">
            Baobab Destination Management Company (DMC) • Sisli, Istanbul, Turkey • TURSAB License #A-15764<br/>
            24/7 Operations Desk: +90 850 309 31 63 • WhatsApp: +90 544 836 28 45
          </div>
        </div>
      </body>
      </html>
    `;

    // Confirmation Email dispatched to the Travel Advisor
    const advisorVoucherHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; line-height: 1.6; color: #1f2937; background-color: #f9fafb; margin: 0; padding: 24px; }
          .container { max-width: 620px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
          .header { background: #121316; color: #ffffff; padding: 28px; text-align: center; border-bottom: 4px solid #f05a28; }
          .brand { font-size: 12px; color: #f05a28; font-weight: bold; text-transform: uppercase; letter-spacing: 0.15em; }
          .title { margin: 8px 0 0 0; font-size: 22px; font-weight: bold; color: #ffffff; }
          .content { padding: 28px; }
          .ref-banner { background: #fff7ed; border: 1px solid #ffedd5; border-radius: 8px; padding: 16px; margin: 18px 0; text-align: center; }
          .ref-title { font-size: 11px; text-transform: uppercase; font-weight: bold; color: #c2410c; letter-spacing: 0.05em; }
          .ref-num { font-size: 22px; font-weight: bold; color: #9a3412; font-family: monospace; margin-top: 4px; }
          .details-table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13.5px; }
          .details-table td { padding: 8px 10px; border-bottom: 1px solid #f3f4f6; }
          .footer { background: #f9fafb; padding: 20px; font-size: 12px; color: #6b7280; text-align: center; border-top: 1px solid #e5e7eb; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <div class="brand">Baobab DMC Turkey • Travel Advisor Trade Desk</div>
            <div class="title">Booking Confirmation Voucher</div>
          </div>

          <div class="content">
            <p>Dear <strong>${data.consultantName}</strong> (${data.agencyName || 'Travel Advisor'}),</p>
            <p>Thank you for booking with <strong>Baobab DMC Turkey</strong>. Your client reservation for <strong>${data.leadCustomerName}</strong> is confirmed under our <strong>25% Wholesale Trade Tariff</strong>.</p>

            <div class="ref-banner">
              <div class="ref-title">Trade Booking Confirmation Reference</div>
              <div class="ref-num">${bookingReference}</div>
            </div>

            <table class="details-table">
              <tr><td><strong>Tour / Excursion:</strong></td><td>${data.tripTitle}</td></tr>
              <tr><td><strong>Travel Date:</strong></td><td>${data.travelDate || 'Confirmed Date'}</td></tr>
              <tr><td><strong>Lead Passenger:</strong></td><td>${data.leadCustomerName} (${guestCount} Guests)</td></tr>
              <tr><td><strong>Retail Value:</strong></td><td>$${totalGrossRetail.toLocaleString()} USD</td></tr>
              <tr><td><strong>25% Net Payable to DMC:</strong></td><td><strong style="color: #f05a28;">$${totalNetPayable.toLocaleString()} USD</strong></td></tr>
              <tr><td><strong>Advisor Commission Earned:</strong></td><td><strong style="color: #059669;">+$${advisorCommission.toLocaleString()} USD</strong></td></tr>
            </table>

            <p>Our ground operations desk in Istanbul is preparing the final service vouchers and VIP arrival welcome pack. Your dedicated B2B Account Manager will be in touch shortly.</p>

            <p><strong>Emergency 24/7 Operations Desk:</strong><br/>
            Phone: +90 850 309 31 63<br/>
            WhatsApp: +90 544 836 28 45<br/>
            Email: trade@baobabdmc.com</p>

            <p style="margin-top: 24px;">Warm regards,<br/><strong>Baobab DMC Ground Operations Team</strong></p>
          </div>

          <div class="footer">
            Baobab Destination Management Company • Sisli, Istanbul, Turkey<br/>
            TURSAB Grade-A Licensed Tour Operator #15764
          </div>
        </div>
      </body>
      </html>
    `;

    const resend = getResendClient();

    if (!resend) {
      console.log(`[Resend Notice] RESEND_API_KEY not configured. Simulated Trade Booking email delivery for Ref ${bookingReference} to ${recipientEmails.join(', ')} and ${data.consultantEmail}`);
      return res.json({
        success: true,
        simulated: true,
        bookingReference,
        message: 'Booking confirmed and recorded. Configure RESEND_API_KEY for live delivery.',
      });
    }

    // Send internal email to DMC management via INQUIRY_RECEIVER_EMAIL
    const internalResult = await resend.emails.send({
      from: fromEmail,
      to: recipientEmails,
      replyTo: data.consultantEmail,
      subject: subject,
      html: internalBookingHtml,
    });

    if (internalResult.error) {
      console.error('[Resend Booking Internal Dispatch Error]:', internalResult.error);
      return res.status(500).json({
        success: false,
        error: internalResult.error.message || 'Failed to dispatch booking notification to internal team.',
        details: internalResult.error
      });
    }

    // Send advisor confirmation copy
    let advisorResult = null;
    try {
      advisorResult = await resend.emails.send({
        from: fromEmail,
        to: [data.consultantEmail],
        subject: `Booking Confirmed: ${data.tripTitle} for ${data.leadCustomerName} (Ref: ${bookingReference})`,
        html: advisorVoucherHtml,
      });
    } catch (err: any) {
      console.warn('[Resend Advisor Copy Warning]:', err?.message || err);
    }

    return res.json({
      success: true,
      simulated: false,
      bookingReference,
      recipients: recipientEmails,
      internalEmailId: internalResult?.data?.id,
      advisorEmailId: advisorResult?.data?.id,
      message: 'Booking confirmation emails successfully dispatched via Resend.',
    });
  } catch (error: any) {
    console.error('[Resend Booking Dispatch Error]:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to dispatch booking confirmation email.',
    });
  }
});

// API Route: Send Diagnostic Test Email via Resend
app.post('/api/test-resend', async (req, res) => {
  try {
    const targetEmail = req.body?.targetEmail || process.env.INQUIRY_RECEIVER_EMAIL?.trim() || 'info@baobabdmc.com';
    const resend = getResendClient();

    if (!resend) {
      return res.status(400).json({
        success: false,
        error: 'RESEND_API_KEY is not configured in server environment variables.',
      });
    }

    const fromEmail = getSenderAddress('Baobab DMC Verification Desk');
    const result = await resend.emails.send({
      from: fromEmail,
      to: [targetEmail],
      subject: `[Resend Verification Test] Baobab DMC - ${new Date().toLocaleTimeString()}`,
      html: `
        <div style="font-family: sans-serif; padding: 24px; max-width: 550px; border: 1px solid #e5e7eb; border-radius: 8px; background: #ffffff;">
          <h2 style="color: #f05a28; margin-top: 0;">Baobab DMC Email Verification Successful</h2>
          <p>This test email confirms that your Resend email infrastructure is operating and delivering properly to your inbox.</p>
          <ul style="line-height: 1.8; font-size: 13.5px; color: #374151;">
            <li><strong>Recipient:</strong> ${targetEmail}</li>
            <li><strong>Sender:</strong> ${fromEmail}</li>
            <li><strong>Timestamp:</strong> ${new Date().toISOString()}</li>
            <li><strong>Domain Status:</strong> Verified (baobabdmc.com)</li>
          </ul>
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 12px; margin-top: 16px; font-size: 12.5px; color: #166534;">
            ✓ Real-time delivery to your inbox is active. Incoming B2B tour inquiries and travel advisor bookings will now be sent directly to you.
          </div>
          <p style="color: #9ca3af; font-size: 11px; margin-top: 20px;">Baobab Destination Management Company • Istanbul, Turkey • TURSAB License #A-15764</p>
        </div>
      `,
    });

    if (result.error) {
      console.error('[Resend Diagnostic Test Error]:', result.error);
      return res.status(500).json({
        success: false,
        error: result.error.message || 'Resend API returned an error',
        details: result.error,
      });
    }

    return res.json({
      success: true,
      emailId: result.data?.id,
      recipient: targetEmail,
      from: fromEmail,
      message: `Diagnostic test email successfully dispatched to ${targetEmail} via Resend.`,
    });
  } catch (error: any) {
    console.error('[Resend Test Route Error]:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Failed to dispatch test email',
    });
  }
});

// Google Search Console: Dynamic Verification Route for HTML file verification method
// Matches e.g. /google1234567890abcdef.html and automatically returns the required verification string
app.get('/google:code([a-zA-Z0-9_-]+).html', (req, res) => {
  const filename = `google${req.params.code}.html`;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`google-site-verification: ${filename}`);
});

// Serve sitemap.xml with proper XML content-type header
app.get('/sitemap.xml', (req, res) => {
  const sitemapPath = path.join(process.cwd(), 'public', 'sitemap.xml');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=43200, stale-while-revalidate=86400');
  res.sendFile(sitemapPath);
});

// Serve robots.txt with proper plain text content-type header
app.get('/robots.txt', (req, res) => {
  const rootRobots = path.join(process.cwd(), 'robots.txt');
  const publicRobots = path.join(process.cwd(), 'public', 'robots.txt');
  const robotsPath = fs.existsSync(rootRobots) ? rootRobots : publicRobots;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=172800');
  res.sendFile(robotsPath);
});

// Serve llms.txt standard for AI crawlers & Large Language Models
app.get('/llms.txt', (req, res) => {
  const rootLlms = path.join(process.cwd(), 'llms.txt');
  const publicLlms = path.join(process.cwd(), 'public', 'llms.txt');
  const llmsPath = fs.existsSync(rootLlms) ? rootLlms : publicLlms;
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=172800');
  res.sendFile(llmsPath);
});

// Serve llms-full.txt comprehensive knowledge base
app.get('/llms-full.txt', (req, res) => {
  const rootLlmsFull = path.join(process.cwd(), 'llms-full.txt');
  const publicLlmsFull = path.join(process.cwd(), 'public', 'llms-full.txt');
  const llmsFullPath = fs.existsSync(rootLlmsFull) ? rootLlmsFull : publicLlmsFull;
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=172800');
  res.sendFile(llmsFullPath);
});

// Serve SEP-1649 MCP Server Card at /.well-known/mcp/server-card.json
app.get('/.well-known/mcp/server-card.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  res.status(200).json(MCP_SERVER_CARD);
});

// Lightweight Streamable HTTP MCP JSON-RPC 2.0 endpoint
app.get('/api/mcp', (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).json({
    protocol: 'mcp',
    protocolVersion: MCP_SERVER_CARD.protocolVersion,
    serverInfo: MCP_SERVER_CARD.serverInfo,
    serverCard: '/.well-known/mcp/server-card.json',
    transport: 'streamable-http',
    instructions: 'Send JSON-RPC 2.0 POST requests (initialize, tools/list, tools/call, resources/list, resources/read) to this endpoint.',
  });
});

app.post('/api/mcp', (req, res) => {
  const { status, payload } = handleMcpJsonRpc(req.body, process.cwd());
  if (status === 202 && payload === null) {
    return res.status(202).end();
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(status).json(payload);
});

// Explicit Markdown alternate endpoints (/index.md, /about.md, /contact.md, /terms.md, /privacy.md, etc.)
app.get('/:page([a-z0-9-]+).md', (req, res, next) => {
  const md = getMarkdownForPath(`/${req.params.page}.md`);
  if (!md) return next();
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Vary', 'Accept');
  res.setHeader('Link', AGENT_LINK_HEADER);
  res.setHeader('x-markdown-tokens', String(Math.ceil(md.length / 4)));
  res.status(200).send(md);
});

// Known page routes (top-level pages + /trip/<slug> from the sitemap). Everything else is a 404.
const isKnownPageRoute = createRouteMatcher(loadTripSlugs());

function sendNotFound(req: express.Request, res: express.Response) {
  res.status(404);
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'HEAD') return res.end();
  if (acceptsMarkdown(req.headers.accept)) {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    return res.send(`# 404 Not Found\n\nThe page \`${req.path}\` does not exist on baobabdmc.com.\n\nSee /llms.txt or /sitemap.xml for the list of available pages.\n`);
  }
  const candidates = [path.join(process.cwd(), 'dist', '404.html'), path.join(process.cwd(), 'public', '404.html')];
  const notFoundPage = candidates.find((p) => fs.existsSync(p));
  if (notFoundPage) return res.sendFile(notFoundPage);
  return res.type('text/plain').send('404 Not Found');
}

// RFC 8288 Link header advertisement & Accept: text/markdown content negotiation for page routes
app.use((req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return next();
  }

  const reqPath = req.path;
  // Skip API, Vite internals, and binary/static asset requests
  if (
    reqPath.startsWith('/api/') ||
    reqPath.startsWith('/assets/') ||
    reqPath.startsWith('/src/') ||
    reqPath.startsWith('/@') ||
    reqPath.startsWith('/node_modules/') ||
    reqPath.startsWith('/.well-known/') ||
    // Any file request (static files decide; unknown ones 404 in the catch-all below)
    /\.[a-z0-9]+$/i.test(reqPath)
  ) {
    return next();
  }

  // Emit RFC 8288 Link headers and Vary: Accept on HTML & Markdown page responses
  res.setHeader('Link', AGENT_LINK_HEADER);
  res.setHeader('Vary', 'Accept');

  if (/^\/legal\/?$/i.test(reqPath)) {
    return res.redirect(301, '/terms');
  }

  // Unknown URLs get a real 404 instead of the SPA shell with HTTP 200
  if (!isKnownPageRoute(reqPath)) {
    return sendNotFound(req, res);
  }

  if (acceptsMarkdown(req.headers.accept)) {
    const md = getMarkdownForPath(reqPath) || getMarkdownForPath('/');
    if (md) {
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('x-markdown-tokens', String(Math.ceil(md.length / 4)));
      return res.status(200).send(md);
    }
  }

  return next();
});

// Vite middleware & Production Serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, { dotfiles: 'allow' }));
    app.get('*', (req, res) => {
      if (!isKnownPageRoute(req.path)) {
        return sendNotFound(req, res);
      }
      res.setHeader('Link', AGENT_LINK_HEADER);
      res.setHeader('Vary', 'Accept');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
