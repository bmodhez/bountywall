import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { eq } from "drizzle-orm";
import { territories, posters, profiles, events } from "./schema";
import { TERRITORIES } from "../lib/constants";
import * as dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

export const TERRITORIES_SEED = TERRITORIES.map((t, index) => ({
  slug: t.slug,
  name: t.name,
  icon: t.icon,
  sortOrder: index + 1,
}));

export const SAMPLE_POSTERS = [
  { name: "BrainForge AI", tagline: "Build autonomous AI workflows in minutes", url: "https://brainforge.ai", territorySlug: "ai-agents-infrastructure", bountyCents: 1700100, sheriffPick: true },
  { name: "PromptLab", tagline: "Collaborative IDE for prompt evals and traces", url: "https://promptlab.dev", territorySlug: "ai-agents-infrastructure", bountyCents: 1200000 },
  { name: "NeuralDeploy", tagline: "One-click serverless GPU model hosting", url: "https://neuraldeploy.com", territorySlug: "ai-agents-infrastructure", bountyCents: 850000 },

  { name: "CodeVault", tagline: "Zero-trust Git secrets management done right", url: "https://codevault.dev", territorySlug: "developer-tools", bountyCents: 1600000, sheriffPick: true },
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

const HALL_OF_FAME_LEGENDS = [
  { name: "OutlawAPI", tagline: "Edge API gateway for indie hackers (Past #1 Champion)", url: "https://outlawapi.dev", territorySlug: "developer-tools", bountyCents: 2100000 },
  { name: "GoldRush AI", tagline: "Autonomous lead research agent (Past #1 Champion)", url: "https://goldrush.ai", territorySlug: "ai-agents-infrastructure", bountyCents: 1950000 },
  { name: "SaloonCRM", tagline: "Dead-simple founder CRM built for speed (Past #1 Champion)", url: "https://salooncrm.co", territorySlug: "sales-lead-generation", bountyCents: 1450000 },
];

async function seed() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("❌ DATABASE_URL is required. Set it in .env.local");
    process.exit(1);
  }

  const sql = postgres(connectionString, { max: 1 });
  const db = drizzle(sql);

  console.log("🌱 Seeding 30 territories & posters...\n");

  for (const t of TERRITORIES_SEED) {
    await db
      .insert(territories)
      .values(t)
      .onConflictDoUpdate({
        target: territories.slug,
        set: { name: t.name, icon: t.icon, sortOrder: t.sortOrder },
      });
  }
  console.log(`   ✅ ${TERRITORIES_SEED.length} territories synced\n`);

  let [demoProfile] = await db
    .insert(profiles)
    .values({
      authId: "demo-seed-user",
      email: "demo@bountywall.lol",
      name: "Demo Sheriff",
      role: "user",
    })
    .onConflictDoNothing()
    .returning();

  if (!demoProfile) {
    [demoProfile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.authId, "demo-seed-user"))
      .limit(1);
  }

  const ownerId = demoProfile?.id;
  if (!ownerId) {
    await sql.end();
    process.exit(1);
  }

  const allTerritories = await db.select().from(territories);
  const territoryMap = new Map(allTerritories.map((t) => [t.slug, t.id]));

  const topByTerritory = new Map<string, number>();
  for (const p of SAMPLE_POSTERS) {
    const prev = topByTerritory.get(p.territorySlug) ?? 0;
    if (p.bountyCents > prev) topByTerritory.set(p.territorySlug, p.bountyCents);
  }

  const now = new Date();

  for (let i = 0; i < SAMPLE_POSTERS.length; i++) {
    const p = SAMPLE_POSTERS[i];
    const territoryId = territoryMap.get(p.territorySlug);
    if (!territoryId) continue;

    const slug = p.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const isTop = topByTerritory.get(p.territorySlug) === p.bountyCents;
    const liveAt = new Date(now.getTime() - (SAMPLE_POSTERS.length - i) * 3600 * 1000);

    await db
      .insert(posters)
      .values({
        ownerId,
        territoryId,
        slug,
        name: p.name,
        tagline: p.tagline,
        url: p.url,
        status: "live",
        currentBountyCents: p.bountyCents,
        totalPaidCents: p.bountyCents,
        clickCount: Math.floor(150 + Math.random() * 4800),
        isSheriffPick: Boolean(p.sheriffPick),
        wasTopOne: isTop,
        liveAt,
        expiresAt: null,
      })
      .onConflictDoNothing();
  }
  console.log(`   ✅ ${SAMPLE_POSTERS.length} live posters synced\n`);

  const pastLive = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
  const pastExpiry = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  for (const legend of HALL_OF_FAME_LEGENDS) {
    const territoryId = territoryMap.get(legend.territorySlug);
    if (!territoryId) continue;
    const slug = legend.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    await db
      .insert(posters)
      .values({
        ownerId,
        territoryId,
        slug,
        name: legend.name,
        tagline: legend.tagline,
        url: legend.url,
        status: "expired",
        currentBountyCents: legend.bountyCents,
        totalPaidCents: legend.bountyCents,
        clickCount: Math.floor(2500 + Math.random() * 8000),
        wasTopOne: true,
        liveAt: pastLive,
        expiresAt: pastExpiry,
      })
      .onConflictDoNothing();
  }

  const existingEvents = await db.select().from(events).limit(1);
  if (existingEvents.length === 0) {
    await db.insert(events).values([
      {
        type: "dethroned" as const,
        territoryId: territoryMap.get("ai-agents-infrastructure")!,
        meta: {
          posterName: "BrainForge AI",
          bountyCents: 1700100,
          dethronedPosterName: "PromptLab",
        },
      },
      {
        type: "dethroned" as const,
        territoryId: territoryMap.get("developer-tools")!,
        meta: {
          posterName: "CodeVault",
          bountyCents: 1600000,
          dethronedPosterName: "DeployBot",
        },
      },
    ]);
  }

  console.log("🎉 Seed complete!");
  await sql.end();
}

seed().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
