import { Resend } from "resend";
import { ReceiptEmail } from "@/emails/receipt";
import { PosterLiveEmail } from "@/emails/poster-live";
import { DethronedEmail } from "@/emails/dethroned";
import { WeeklyDigestEmail, type DigestTerritoryGroup } from "@/emails/weekly-digest";
import { formatBounty } from "@/lib/ranking";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL ?? "bounties@bountywall.lol";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "https://bountywall.lol";

async function safeSend(opts: {
  to: string;
  subject: string;
  react: React.ReactElement;
}): Promise<boolean> {
  if (!resend) {
    console.info(`[Email skipped - no RESEND_API_KEY] To: ${opts.to} | Subject: ${opts.subject}`);
    return false;
  }

  try {
    const { error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: opts.to,
      subject: opts.subject,
      react: opts.react,
    });
    if (error) {
      console.error("[Resend Error]", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[Email Send Failed]", err);
    return false;
  }
}

export async function sendReceiptEmail(params: {
  to: string;
  posterName: string;
  posterSlug: string;
  territoryName: string;
  amountCents: number;
  paymentId: string;
}) {
  return safeSend({
    to: params.to,
    subject: `Receipt: ${params.posterName} bounty (${formatBounty(params.amountCents)})`,
    react: ReceiptEmail({
      posterName: params.posterName,
      territoryName: params.territoryName,
      amountFormatted: formatBounty(params.amountCents),
      paymentId: params.paymentId,
      posterUrl: `${APP_URL}/poster/${params.posterSlug}`,
    }),
  });
}

export async function sendPosterLiveEmail(params: {
  to: string;
  posterName: string;
  posterSlug: string;
  territoryName: string;
  rank: number;
  bountyCents: number;
}) {
  return safeSend({
    to: params.to,
    subject: `🎯 ${params.posterName} is live at #${params.rank} in ${params.territoryName}!`,
    react: PosterLiveEmail({
      posterName: params.posterName,
      territoryName: params.territoryName,
      rank: params.rank,
      bountyFormatted: formatBounty(params.bountyCents),
      posterUrl: `${APP_URL}/poster/${params.posterSlug}`,
      badgeUrl: `${APP_URL}/badge/${params.posterSlug}.svg`,
    }),
  });
}

export async function sendDethronedEmail(params: {
  to: string;
  posterId: string;
  posterName: string;
  challengerName: string;
  territoryName: string;
  challengerBountyCents: number;
}) {
  return safeSend({
    to: params.to,
    subject: `👑 Dethroned! ${params.challengerName} took #1 in ${params.territoryName}`,
    react: DethronedEmail({
      posterName: params.posterName,
      challengerName: params.challengerName,
      territoryName: params.territoryName,
      challengerBountyFormatted: formatBounty(params.challengerBountyCents),
      reclaimAmountFormatted: formatBounty(params.challengerBountyCents + 100),
      reclaimUrl: `${APP_URL}/post?topup=${params.posterId}`,
    }),
  });
}

export async function sendWeeklyDigestEmail(params: {
  to: string;
  groups: DigestTerritoryGroup[];
}) {
  return safeSend({
    to: params.to,
    subject: `🤠 Weekly Bounty Wall Top 3 Roundup`,
    react: WeeklyDigestEmail({
      groups: params.groups,
      appUrl: APP_URL,
    }),
  });
}
