/**
 * Bounty Wall Design System — Modern Wild West Theme
 */

export const THEME = {
  colors: {
    parchment: "#F3EAD6",
    parchmentLight: "#FAF5EA",
    parchmentDark: "#E4D5B4",
    inkBrown: "#23160C",
    rustRed: "#B54122",
    rustRedLight: "#CC5232",
    gold: "#C9962B",
    goldLight: "#E2B34B",
    darkWood: "#3A2616",
    darkWoodLight: "#5A3E26",

    // Dark mode (Modern Night Saloon)
    saloonBg: "#130D09",
    saloonSurface: "#1E1510",
    saloonSurfaceLight: "#2B1F18",
    saloonText: "#F4ECE1",
    saloonMuted: "#9E8D7B",
  },
  fonts: {
    display: "var(--font-display)",
    body: "var(--font-body)",
  },
  borderRadius: {
    poster: "16px",
    button: "12px",
    card: "16px",
  },
} as const;

export const TERRITORIES = [
  { slug: "ai-agents-infrastructure", name: "AI Agents & Infrastructure", shortName: "AI Agents", icon: "🤖" },
  { slug: "seo-ai-visibility", name: "SEO & AI Visibility", shortName: "SEO", icon: "🔍" },
  { slug: "marketing-advertising", name: "Marketing & Advertising", shortName: "Marketing", icon: "📣" },
  { slug: "analytics", name: "Analytics", shortName: "Analytics", icon: "📊" },
  { slug: "crypto-web3-investing", name: "Crypto, Web3 & Investing", shortName: "Crypto", icon: "₿" },
  { slug: "developer-tools", name: "Developer Tools", shortName: "Developer", icon: "🛠️" },
  { slug: "business-finance-legal", name: "Business, Finance & Legal", shortName: "Finance", icon: "💼" },
  { slug: "security-privacy-compliance", name: "Security, Privacy & Compliance", shortName: "Security", icon: "🛡️" },
  { slug: "health-fitness-wellness", name: "Health, Fitness & Wellness", shortName: "Health", icon: "💊" },
  { slug: "social-media-creator-tools", name: "Social Media & Creator Tools", shortName: "Creators", icon: "🎨" },
  { slug: "leaderboards-attention", name: "Leaderboards & Attention Markets", shortName: "Leaderboards", icon: "🏆" },
  { slug: "hiring-jobs-careers", name: "Hiring, Jobs & Careers", shortName: "Hiring", icon: "🤝" },
  { slug: "education-learning", name: "Education & Learning", shortName: "Education", icon: "📚" },
  { slug: "agencies-studios-services", name: "Agencies, Studios & Services", shortName: "Agencies", icon: "🏢" },
  { slug: "ecommerce-retail", name: "Ecommerce & Retail", shortName: "Ecommerce", icon: "🛒" },
  { slug: "domains-web-assets", name: "Domains & Web Assets", shortName: "Domains", icon: "🔗" },
  { slug: "games-entertainment", name: "Games & Entertainment", shortName: "Games", icon: "🎮" },
  { slug: "people-profiles", name: "People & Profiles", shortName: "Profiles", icon: "👤" },
  { slug: "productivity-personal-tools", name: "Productivity & Personal Tools", shortName: "Productivity", icon: "⚡" },
  { slug: "product-management", name: "Product Management", shortName: "Product", icon: "📋" },
  { slug: "design-creative", name: "Design & Creative", shortName: "Design", icon: "✏️" },
  { slug: "writing-content", name: "Writing & Content", shortName: "Writing", icon: "✍️" },
  { slug: "directories-launch-discovery", name: "Directories, Launch & Discovery", shortName: "Directories", icon: "🚀" },
  { slug: "ai-media-generation", name: "AI Media Generation", shortName: "AI Media", icon: "🎬" },
  { slug: "audio-voice-podcasting", name: "Audio, Voice & Podcasting", shortName: "Audio", icon: "🎙️" },
  { slug: "sales-lead-generation", name: "Sales & Lead Generation", shortName: "Sales", icon: "📈" },
  { slug: "travel-local-lifestyle", name: "Travel, Local & Lifestyle", shortName: "Travel", icon: "✈️" },
  { slug: "real-estate-property", name: "Real Estate & Property", shortName: "Real Estate", icon: "🏠" },
  { slug: "media-news", name: "Media & News", shortName: "Media", icon: "📰" },
  { slug: "other", name: "Other", shortName: "Other", icon: "🌐" },
] as const;

export const COPY = {
  siteName: "Bounty Wall",
  siteTagline: "Claim your spot on the wall",
  siteDescription:
    "The public wall where founders and makers post bounties to rank their products. Higher bounty, higher rank.",
  cta: "Post a Bounty",
  ctaShort: "Post Bounty",
  takeTheWall: "Take the Wall",
  dethroned: "Dethroned!",
  mostWanted: "Most Wanted",
  sheriffPick: "Sheriff's Pick",
  hallOfFame: "Hall of Fame",
  territory: "Territory",
  territories: "Territories",
} as const;
