import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import type {
  Poster,
  Territory,
  Profile,
  BountyPayment,
  Event,
  PosterWithTerritory,
  EventWithPoster,
} from "@/db/types";
import { TERRITORIES } from "@/lib/constants";

interface TestStoreData {
  profiles: Profile[];
  territories: Territory[];
  posters: Poster[];
  payments: BountyPayment[];
  events: Event[];
  clicks: Array<{
    id: string;
    posterId: string;
    ipHash: string;
    referrer: string | null;
    country: string | null;
    createdAt: string;
  }>;
}

const STORE_PATH =
  process.env.BOUNTYWALL_TEST_STORE_FILE ||
  path.join(os.tmpdir(), "bountywall-test-store.json");

function createInitialStore(): TestStoreData {
  const now = new Date();
  const pastDate = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);

  const demoProfile: Profile = {
    id: "00000000-0000-4000-8000-000000000001",
    authId: "test-user-1",
    email: "sheriff@bountywall.lol",
    name: "Test Sheriff",
    avatarUrl: null,
    role: "admin",
    createdAt: now,
  };

  const territoriesList: Territory[] = TERRITORIES.map((t, idx) => ({
    id: `00000000-0000-4000-8000-0000000001${String(idx + 1).padStart(2, "0")}`,
    slug: t.slug,
    name: t.name,
    icon: t.icon,
    sortOrder: idx + 1,
    createdAt: now,
  }));

  const tMap = new Map(territoriesList.map((t) => [t.slug, t.id]));

  const seedItems = [
    { name: "BrainForge AI", tagline: "Build autonomous AI workflows in minutes", url: "https://brainforge.ai", territorySlug: "ai-agents-infrastructure", bountyCents: 1700100, sheriff: true },
    { name: "PromptLab", tagline: "Collaborative IDE for prompt evals and traces", url: "https://promptlab.dev", territorySlug: "ai-agents-infrastructure", bountyCents: 1200000 },
    { name: "NeuralDeploy", tagline: "One-click serverless GPU model hosting", url: "https://neuraldeploy.com", territorySlug: "ai-agents-infrastructure", bountyCents: 850000 },

    { name: "CodeVault", tagline: "Zero-trust Git secrets management done right", url: "https://codevault.dev", territorySlug: "developer-tools", bountyCents: 1600000, sheriff: true },
    { name: "DeployBot", tagline: "Zero-downtime rolling deployments for teams", url: "https://deploybot.io", territorySlug: "developer-tools", bountyCents: 1100000 },
    { name: "TerminalX", tagline: "GPU-accelerated terminal built for speed", url: "https://terminalx.dev", territorySlug: "developer-tools", bountyCents: 750000 },

    { name: "ViralLoop", tagline: "Referral programs that convert traffic into customers", url: "https://viralloop.co", territorySlug: "marketing-advertising", bountyCents: 1500000 },
    { name: "AdSpend Optimizer", tagline: "Cut wasted paid acquisition spend by 40%", url: "https://adspend.io", territorySlug: "marketing-advertising", bountyCents: 950000 },
    { name: "CopyMuse", tagline: "Landing page copy tested with live heatmaps", url: "https://copymuse.ai", territorySlug: "marketing-advertising", bountyCents: 500000 },

    { name: "RankTracker Pro", tagline: "Real-time SERP & AI search visibility tracker", url: "https://ranktrackerpro.com", territorySlug: "seo-ai-visibility", bountyCents: 1400000 },
    { name: "BacklinkHunter", tagline: "Find high-authority link gaps competitors miss", url: "https://backlinkhunter.io", territorySlug: "seo-ai-visibility", bountyCents: 800000 },

    { name: "WalletGuard", tagline: "Real-time smart contract firewall & scanner", url: "https://walletguard.xyz", territorySlug: "crypto-web3-investing", bountyCents: 1200000 },
    { name: "DeFi Radar", tagline: "Track verified yields and liquidity across chains", url: "https://defiradar.io", territorySlug: "crypto-web3-investing", bountyCents: 700000 },

    { name: "MetricsDash", tagline: "Privacy-first SaaS & product analytics", url: "https://metricsdash.io", territorySlug: "analytics", bountyCents: 1050000 },
    { name: "ChurnGuard", tagline: "Predict and prevent customer cancellations", url: "https://churnguard.com", territorySlug: "business-finance-legal", bountyCents: 1000000 },
    { name: "ShieldAudit", tagline: "Automated SOC2 & compliance checks", url: "https://shieldaudit.io", territorySlug: "security-privacy-compliance", bountyCents: 980000 },
    { name: "MedTrack", tagline: "Smart medication and biomarker reminders", url: "https://medtrack.health", territorySlug: "health-fitness-wellness", bountyCents: 920000 },
    { name: "CreatorKit", tagline: "All-in-one storefront and CRM for creators", url: "https://creatorkit.com", territorySlug: "social-media-creator-tools", bountyCents: 1100000 },
    { name: "RankArena", tagline: "Curated startup discovery leaderboards", url: "https://rankarena.co", territorySlug: "leaderboards-attention", bountyCents: 890000 },
    { name: "TalentLasso", tagline: "Vetted engineering & design hiring network", url: "https://talentlasso.com", territorySlug: "hiring-jobs-careers", bountyCents: 840000 },
    { name: "SkillForge", tagline: "Hands-on engineering courses with sandboxes", url: "https://skillforge.dev", territorySlug: "education-learning", bountyCents: 900000 },
    { name: "ShipStudio", tagline: "Fixed-scope MVP engineering studio", url: "https://shipstudio.co", territorySlug: "agencies-studios-services", bountyCents: 760000 },
    { name: "CartPulse", tagline: "Checkout recovery & upsells for DTC stores", url: "https://cartpulse.shop", territorySlug: "ecommerce-retail", bountyCents: 680000 },
    { name: "NameVault", tagline: "Brandable domains & startup naming studio", url: "https://namevault.io", territorySlug: "domains-web-assets", bountyCents: 640000 },
    { name: "PixelForge", tagline: "No-code 2D game engine for indie creators", url: "https://pixelforge.gg", territorySlug: "games-entertainment", bountyCents: 900000 },
    { name: "MakerBio", tagline: "Portfolio & verified shipping log for founders", url: "https://makerbio.me", territorySlug: "people-profiles", bountyCents: 540000 },
    { name: "FocusGrid", tagline: "Calm daily planner & deep-work timer", url: "https://focusgrid.app", territorySlug: "productivity-personal-tools", bountyCents: 620000 },
    { name: "FeedbackFish", tagline: "Lightweight in-app feedback & roadmaps", url: "https://feedbackfish.io", territorySlug: "product-management", bountyCents: 600000 },
    { name: "ColorPal", tagline: "Accessible brand palette generator", url: "https://colorpal.design", territorySlug: "design-creative", bountyCents: 800000 },
    { name: "QuillCraft", tagline: "Editorial workspace for long-form writers", url: "https://quillcraft.co", territorySlug: "writing-content", bountyCents: 580000 },
    { name: "LaunchList", tagline: "Submit your startup to 80+ curated directories", url: "https://launchlist.dev", territorySlug: "directories-launch-discovery", bountyCents: 520000 },
    { name: "FrameMint", tagline: "Product demo videos and 3D renders in minutes", url: "https://framemint.ai", territorySlug: "ai-media-generation", bountyCents: 490000 },
    { name: "PodFlow", tagline: "Studio-quality podcast recording in browser", url: "https://podflow.fm", territorySlug: "audio-voice-podcasting", bountyCents: 470000 },
    { name: "LeadScout", tagline: "Verified B2B contact & intent enrichment", url: "https://leadscout.io", territorySlug: "sales-lead-generation", bountyCents: 450000 },
    { name: "TravelHack", tagline: "Direct flight deal alerts & route optimizers", url: "https://travelhack.deals", territorySlug: "travel-local-lifestyle", bountyCents: 380000 },
    { name: "PropPulse", tagline: "Modern listing & tour scheduling for agents", url: "https://proppulse.co", territorySlug: "real-estate-property", bountyCents: 360000 },
    { name: "BriefDigest", tagline: "5-minute daily briefing for startup operators", url: "https://briefdigest.com", territorySlug: "media-news", bountyCents: 340000 },
    { name: "PetMatch", tagline: "Verified local shelter adoption platform", url: "https://petmatch.co", territorySlug: "other", bountyCents: 500000 },
  ];

  const postersList: Poster[] = seedItems.map((item, idx) => ({
    id: `00000000-0000-4000-8000-0000000002${String(idx + 1).padStart(2, "0")}`,
    ownerId: demoProfile.id,
    territoryId: tMap.get(item.territorySlug)!,
    slug: item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name: item.name,
    tagline: item.tagline,
    description: `${item.name} — ${item.tagline}. Featured on Bounty Wall.`,
    url: item.url,
    logoUrl: null,
    status: "live",
    currentBountyCents: item.bountyCents,
    totalPaidCents: item.bountyCents,
    clickCount: 420 + idx * 110,
    isSheriffPick: Boolean(item.sheriff),
    wasTopOne: idx === 0 || idx === 3 || idx === 6 || idx === 9,
    liveAt: new Date(now.getTime() - (idx + 1) * 3600 * 1000),
    expiresAt: null,
    expiryReminderSentAt: null,
    createdAt: now,
    updatedAt: now,
  }));

  postersList.push({
    id: "00000000-0000-4000-8000-000000000299",
    ownerId: demoProfile.id,
    territoryId: tMap.get("ai-agents-infrastructure")!,
    slug: "goldrush-ai",
    name: "GoldRush AI",
    tagline: "Autonomous lead research agent (Past #1 Champion)",
    description: "Former #1 legend of AI Agents & Infrastructure.",
    url: "https://goldrush.ai",
    logoUrl: null,
    status: "expired",
    currentBountyCents: 1950000,
    totalPaidCents: 1950000,
    clickCount: 6200,
    isSheriffPick: false,
    wasTopOne: true,
    liveAt: pastDate,
    expiresAt: new Date(now.getTime() - 24 * 60 * 60 * 1000),
    expiryReminderSentAt: null,
    createdAt: pastDate,
    updatedAt: pastDate,
  });

  const eventsList: Event[] = [
    {
      id: crypto.randomUUID(),
      type: "dethroned",
      posterId: postersList[0].id,
      territoryId: postersList[0].territoryId,
      meta: {
        posterName: "BrainForge AI",
        bountyCents: 1700100,
        dethronedPosterName: "PromptLab",
      },
      createdAt: new Date(now.getTime() - 1800 * 1000),
    },
    {
      id: crypto.randomUUID(),
      type: "claimed",
      posterId: postersList[3].id,
      territoryId: postersList[3].territoryId,
      meta: {
        posterName: "CodeVault",
        bountyCents: 1600000,
      },
      createdAt: new Date(now.getTime() - 3600 * 1000),
    },
  ];

  return {
    profiles: [demoProfile],
    territories: territoriesList,
    posters: postersList,
    payments: [],
    events: eventsList,
    clicks: [],
  };
}

function hydrateDates(raw: TestStoreData): TestStoreData {
  return {
    ...raw,
    profiles: raw.profiles.map((p) => ({ ...p, createdAt: new Date(p.createdAt) })),
    territories: raw.territories.map((t) => ({ ...t, createdAt: new Date(t.createdAt) })),
    posters: raw.posters.map((p) => ({
      ...p,
      liveAt: p.liveAt ? new Date(p.liveAt) : null,
      expiresAt: p.expiresAt ? new Date(p.expiresAt) : null,
      expiryReminderSentAt: p.expiryReminderSentAt ? new Date(p.expiryReminderSentAt) : null,
      createdAt: new Date(p.createdAt),
      updatedAt: new Date(p.updatedAt),
    })),
    payments: raw.payments.map((pay) => ({ ...pay, createdAt: new Date(pay.createdAt) })),
    events: raw.events.map((e) => ({ ...e, createdAt: new Date(e.createdAt) })),
  };
}

export function readTestStore(): TestStoreData {
  if (!fs.existsSync(/*turbopackIgnore: true*/ STORE_PATH)) {
    const initial = createInitialStore();
    fs.writeFileSync(/*turbopackIgnore: true*/ STORE_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  const content = fs.readFileSync(/*turbopackIgnore: true*/ STORE_PATH, "utf-8");
  const parsed = hydrateDates(JSON.parse(content) as TestStoreData);
  const existingSlugs = new Set(parsed.territories.map((t) => t.slug));
  const needsReseed =
    parsed.territories.length !== TERRITORIES.length ||
    TERRITORIES.some((t) => !existingSlugs.has(t.slug)) ||
    parsed.posters.some((p) => p.status === "live" && p.expiresAt !== null);
  if (needsReseed) {
    const initial = createInitialStore();
    fs.writeFileSync(/*turbopackIgnore: true*/ STORE_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  return parsed;
}

export function writeTestStore(data: TestStoreData): void {
  fs.writeFileSync(/*turbopackIgnore: true*/ STORE_PATH, JSON.stringify(data, null, 2));
}

export function resetTestStore(): void {
  const initial = createInitialStore();
  writeTestStore(initial);
}

export function testGetMostWanted(limit = 20, offset = 0): PosterWithTerritory[] {
  const store = readTestStore();
  const tMap = new Map(store.territories.map((t) => [t.id, t]));
  return store.posters
    .filter((p) => p.status === "live")
    .sort((a, b) => {
      if (b.currentBountyCents !== a.currentBountyCents) {
        return b.currentBountyCents - a.currentBountyCents;
      }
      return (a.liveAt?.getTime() ?? 0) - (b.liveAt?.getTime() ?? 0);
    })
    .slice(offset, offset + limit)
    .map((p) => ({ ...p, territory: tMap.get(p.territoryId)! }));
}

export function testGetTerritoryPosters(
  territorySlug: string,
  limit = 20,
  offset = 0,
): { posters: PosterWithTerritory[]; total: number } {
  const store = readTestStore();
  const territory = store.territories.find((t) => t.slug === territorySlug);
  if (!territory) return { posters: [], total: 0 };
  const matching = store.posters
    .filter(
      (p) =>
        p.territoryId === territory.id &&
        p.status === "live",
    )
    .sort((a, b) => {
      if (b.currentBountyCents !== a.currentBountyCents) {
        return b.currentBountyCents - a.currentBountyCents;
      }
      return (a.liveAt?.getTime() ?? 0) - (b.liveAt?.getTime() ?? 0);
    });

  return {
    total: matching.length,
    posters: matching.slice(offset, offset + limit).map((p) => ({ ...p, territory })),
  };
}

export function testGetEvents(limit = 20): EventWithPoster[] {
  const store = readTestStore();
  const pMap = new Map(store.posters.map((p) => [p.id, p]));
  const tMap = new Map(store.territories.map((t) => [t.id, t]));
  return store.events
    .slice()
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(0, limit)
    .map((e) => ({
      ...e,
      poster: e.posterId ? (pMap.get(e.posterId) ?? null) : null,
      territory: e.territoryId ? (tMap.get(e.territoryId) ?? null) : null,
    }));
}
