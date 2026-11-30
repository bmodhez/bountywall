import { redirect } from "next/navigation";

const DATAFAST_SHARE_URL =
  process.env.NEXT_PUBLIC_DATAFAST_SHARE_URL ??
  "https://datafa.st/share/6b0c5480266bb33efbbcf65c";

export default function StatsRedirectPage() {
  redirect(DATAFAST_SHARE_URL);
}
