-- ─── Bounty Wall: Seed Data SQL (All 30 Territories + Sample Posters + Hall of Fame + Events) ───
-- Safe to run directly in the Supabase SQL Editor after `db/supabase-setup.sql` (idempotent).

-- 1. Upsert All 30 Territories
INSERT INTO "public"."territories" ("slug", "name", "icon", "sort_order") VALUES
  ('ai-agents-infrastructure', 'AI Agents & Infrastructure', '🤖', 1),
  ('seo-ai-visibility', 'SEO & AI Visibility', '🔍', 2),
  ('marketing-advertising', 'Marketing & Advertising', '📣', 3),
  ('analytics', 'Analytics', '📊', 4),
  ('crypto-web3-investing', 'Crypto, Web3 & Investing', '₿', 5),
  ('developer-tools', 'Developer Tools', '🛠️', 6),
  ('business-finance-legal', 'Business, Finance & Legal', '💼', 7),
  ('security-privacy-compliance', 'Security, Privacy & Compliance', '🛡️', 8),
  ('health-fitness-wellness', 'Health, Fitness & Wellness', '💊', 9),
  ('social-media-creator-tools', 'Social Media & Creator Tools', '🎨', 10),
  ('leaderboards-attention', 'Leaderboards & Attention Markets', '🏆', 11),
  ('hiring-jobs-careers', 'Hiring, Jobs & Careers', '🤝', 12),
  ('education-learning', 'Education & Learning', '📚', 13),
  ('agencies-studios-services', 'Agencies, Studios & Services', '🏢', 14),
  ('ecommerce-retail', 'Ecommerce & Retail', '🛒', 15),
  ('domains-web-assets', 'Domains & Web Assets', '🔗', 16),
  ('games-entertainment', 'Games & Entertainment', '🎮', 17),
  ('people-profiles', 'People & Profiles', '👤', 18),
  ('productivity-personal-tools', 'Productivity & Personal Tools', '⚡', 19),
  ('product-management', 'Product Management', '📋', 20),
  ('design-creative', 'Design & Creative', '✏️', 21),
  ('writing-content', 'Writing & Content', '✍️', 22),
  ('directories-launch-discovery', 'Directories, Launch & Discovery', '🚀', 23),
  ('ai-media-generation', 'AI Media Generation', '🎬', 24),
  ('audio-voice-podcasting', 'Audio, Voice & Podcasting', '🎙️', 25),
  ('sales-lead-generation', 'Sales & Lead Generation', '📈', 26),
  ('travel-local-lifestyle', 'Travel, Local & Lifestyle', '✈️', 27),
  ('real-estate-property', 'Real Estate & Property', '🏠', 28),
  ('media-news', 'Media & News', '📰', 29),
  ('other', 'Other', '🌐', 30)
ON CONFLICT ("slug") DO UPDATE SET
  "name" = EXCLUDED."name",
  "icon" = EXCLUDED."icon",
  "sort_order" = EXCLUDED."sort_order";

-- 2. Seed Demo Profile
INSERT INTO "public"."profiles" ("auth_id", "email", "name", "role")
VALUES ('demo-seed-user', 'demo@bountywall.lol', 'Demo Sheriff', 'user')
ON CONFLICT ("auth_id") DO NOTHING;

-- 3. Seed Sample Live Posters & Hall of Fame Legends
WITH owner_row AS (
  SELECT id FROM "public"."profiles" WHERE auth_id = 'demo-seed-user' LIMIT 1
),
poster_data (slug, name, tagline, url, territory_slug, status, bounty_cents, click_count, is_sheriff_pick, was_top_one, live_offset_hours, expire_offset_days) AS (
  VALUES
    ('brainforge-ai', 'BrainForge AI', 'Build autonomous AI workflows in minutes', 'https://brainforge.ai', 'ai-agents-infrastructure', 'live'::poster_status, 1700100, 4280, true, true, -38, 7),
    ('promptlab', 'PromptLab', 'Collaborative IDE for prompt evals and traces', 'https://promptlab.dev', 'ai-agents-infrastructure', 'live'::poster_status, 1200000, 2910, false, false, -37, 7),
    ('neuraldeploy', 'NeuralDeploy', 'One-click serverless GPU model hosting', 'https://neuraldeploy.com', 'ai-agents-infrastructure', 'live'::poster_status, 850000, 1840, false, false, -36, 7),

    ('codevault', 'CodeVault', 'Zero-trust Git secrets management done right', 'https://codevault.dev', 'developer-tools', 'live'::poster_status, 1600000, 3890, true, true, -35, 7),
    ('deploybot', 'DeployBot', 'Zero-downtime rolling deployments for teams', 'https://deploybot.io', 'developer-tools', 'live'::poster_status, 1100000, 2410, false, false, -34, 7),
    ('terminalx', 'TerminalX', 'GPU-accelerated terminal built for speed', 'https://terminalx.dev', 'developer-tools', 'live'::poster_status, 750000, 1520, false, false, -33, 7),

    ('viralloop', 'ViralLoop', 'Referral programs that convert traffic into customers', 'https://viralloop.co', 'marketing-advertising', 'live'::poster_status, 1500000, 2740, false, true, -32, 7),
    ('adspend-optimizer', 'AdSpend Optimizer', 'Cut wasted paid acquisition spend by 40%', 'https://adspend.io', 'marketing-advertising', 'live'::poster_status, 950000, 1930, false, false, -31, 7),
    ('copymuse', 'CopyMuse', 'Landing page copy tested with live heatmaps', 'https://copymuse.ai', 'marketing-advertising', 'live'::poster_status, 500000, 890, false, false, -30, 7),

    ('ranktracker-pro', 'RankTracker Pro', 'Real-time SERP & AI search visibility tracker', 'https://ranktrackerpro.com', 'seo-ai-visibility', 'live'::poster_status, 1400000, 3120, false, true, -29, 7),
    ('backlinkhunter', 'BacklinkHunter', 'Find high-authority link gaps competitors miss', 'https://backlinkhunter.io', 'seo-ai-visibility', 'live'::poster_status, 800000, 1680, false, false, -28, 7),

    ('walletguard', 'WalletGuard', 'Real-time smart contract firewall & scanner', 'https://walletguard.xyz', 'crypto-web3-investing', 'live'::poster_status, 1200000, 2650, false, true, -27, 7),
    ('defi-radar', 'DeFi Radar', 'Track verified yields and liquidity across chains', 'https://defiradar.io', 'crypto-web3-investing', 'live'::poster_status, 700000, 1320, false, false, -26, 7),

    ('metricsdash', 'MetricsDash', 'Privacy-first SaaS & product analytics', 'https://metricsdash.io', 'analytics', 'live'::poster_status, 1050000, 2110, false, true, -25, 7),
    ('churnguard', 'ChurnGuard', 'Predict and prevent customer cancellations', 'https://churnguard.com', 'business-finance-legal', 'live'::poster_status, 1000000, 2080, false, true, -24, 7),
    ('shieldaudit', 'ShieldAudit', 'Automated SOC2 & compliance checks', 'https://shieldaudit.io', 'security-privacy-compliance', 'live'::poster_status, 980000, 1790, false, true, -23, 7),
    ('medtrack', 'MedTrack', 'Smart medication and biomarker reminders', 'https://medtrack.health', 'health-fitness-wellness', 'live'::poster_status, 920000, 1540, false, true, -22, 7),
    ('creatorkit', 'CreatorKit', 'All-in-one storefront and CRM for creators', 'https://creatorkit.com', 'social-media-creator-tools', 'live'::poster_status, 1100000, 2340, false, true, -21, 7),
    ('rankarena', 'RankArena', 'Curated startup discovery leaderboards', 'https://rankarena.co', 'leaderboards-attention', 'live'::poster_status, 890000, 1660, false, true, -20, 7),
    ('talentlasso', 'TalentLasso', 'Vetted engineering & design hiring network', 'https://talentlasso.com', 'hiring-jobs-careers', 'live'::poster_status, 840000, 1410, false, true, -19, 7),
    ('skillforge', 'SkillForge', 'Hands-on engineering courses with sandboxes', 'https://skillforge.dev', 'education-learning', 'live'::poster_status, 900000, 1890, false, true, -18, 7),
    ('shipstudio', 'ShipStudio', 'Fixed-scope MVP engineering studio', 'https://shipstudio.co', 'agencies-studios-services', 'live'::poster_status, 760000, 1330, false, true, -17, 7),
    ('cartpulse', 'CartPulse', 'Checkout recovery & upsells for DTC stores', 'https://cartpulse.shop', 'ecommerce-retail', 'live'::poster_status, 680000, 1210, false, true, -16, 7),
    ('namevault', 'NameVault', 'Brandable domains & startup naming studio', 'https://namevault.io', 'domains-web-assets', 'live'::poster_status, 640000, 1120, false, true, -15, 7),
    ('pixelforge', 'PixelForge', 'No-code 2D game engine for indie creators', 'https://pixelforge.gg', 'games-entertainment', 'live'::poster_status, 900000, 2150, false, true, -14, 7),
    ('makerbio', 'MakerBio', 'Portfolio & verified shipping log for founders', 'https://makerbio.me', 'people-profiles', 'live'::poster_status, 540000, 890, false, true, -13, 7),
    ('focusgrid', 'FocusGrid', 'Calm daily planner & deep-work timer', 'https://focusgrid.app', 'productivity-personal-tools', 'live'::poster_status, 620000, 1080, false, true, -12, 7),
    ('feedbackfish', 'FeedbackFish', 'Lightweight in-app feedback & roadmaps', 'https://feedbackfish.io', 'product-management', 'live'::poster_status, 600000, 1120, false, true, -11, 7),
    ('colorpal', 'ColorPal', 'Accessible brand palette generator', 'https://colorpal.design', 'design-creative', 'live'::poster_status, 800000, 1770, false, true, -10, 7),
    ('quillcraft', 'QuillCraft', 'Editorial workspace for long-form writers', 'https://quillcraft.co', 'writing-content', 'live'::poster_status, 580000, 940, false, true, -9, 7),
    ('launchlist', 'LaunchList', 'Submit your startup to 80+ curated directories', 'https://launchlist.dev', 'directories-launch-discovery', 'live'::poster_status, 520000, 880, false, true, -8, 7),
    ('framemint', 'FrameMint', 'Product demo videos and 3D renders in minutes', 'https://framemint.ai', 'ai-media-generation', 'live'::poster_status, 490000, 790, false, true, -7, 7),
    ('podflow', 'PodFlow', 'Studio-quality podcast recording in browser', 'https://podflow.fm', 'audio-voice-podcasting', 'live'::poster_status, 470000, 760, false, true, -6, 7),
    ('leadscout', 'LeadScout', 'Verified B2B contact & intent enrichment', 'https://leadscout.io', 'sales-lead-generation', 'live'::poster_status, 450000, 710, false, true, -5, 7),
    ('travelhack', 'TravelHack', 'Direct flight deal alerts & route optimizers', 'https://travelhack.deals', 'travel-local-lifestyle', 'live'::poster_status, 380000, 610, false, true, -4, 7),
    ('proppulse', 'PropPulse', 'Modern listing & tour scheduling for agents', 'https://proppulse.co', 'real-estate-property', 'live'::poster_status, 360000, 580, false, true, -3, 7),
    ('briefdigest', 'BriefDigest', '5-minute daily briefing for startup operators', 'https://briefdigest.com', 'media-news', 'live'::poster_status, 340000, 520, false, true, -2, 7),
    ('petmatch', 'PetMatch', 'Verified local shelter adoption platform', 'https://petmatch.co', 'other', 'live'::poster_status, 500000, 940, false, true, -1, 7),

    ('outlawapi', 'OutlawAPI', 'Edge API gateway for indie hackers (Past #1 Champion)', 'https://outlawapi.dev', 'developer-tools', 'expired'::poster_status, 2100000, 7420, false, true, -336, -7),
    ('goldrush-ai', 'GoldRush AI', 'Autonomous lead research agent (Past #1 Champion)', 'https://goldrush.ai', 'ai-agents-infrastructure', 'expired'::poster_status, 1950000, 6210, false, true, -336, -7),
    ('salooncrm', 'SaloonCRM', 'Dead-simple founder CRM built for speed (Past #1 Champion)', 'https://salooncrm.co', 'sales-lead-generation', 'expired'::poster_status, 1450000, 4890, false, true, -336, -7)
)
INSERT INTO "public"."posters" (
  "owner_id",
  "territory_id",
  "slug",
  "name",
  "tagline",
  "url",
  "status",
  "current_bounty_cents",
  "total_paid_cents",
  "click_count",
  "is_sheriff_pick",
  "was_top_one",
  "live_at",
  "expires_at"
)
SELECT
  owner_row.id,
  t.id,
  pd.slug,
  pd.name,
  pd.tagline,
  pd.url,
  pd.status,
  pd.bounty_cents,
  pd.bounty_cents,
  pd.click_count,
  pd.is_sheriff_pick,
  pd.was_top_one,
  now() + (pd.live_offset_hours || ' hours')::interval,
  CASE WHEN pd.status = 'live' THEN NULL ELSE now() + (pd.expire_offset_days || ' days')::interval END
FROM poster_data pd
CROSS JOIN owner_row
JOIN "public"."territories" t ON t.slug = pd.territory_slug
ON CONFLICT ("slug") DO NOTHING;
