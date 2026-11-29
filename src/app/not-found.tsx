import Link from "next/link";

export default function NotFound() {
  return (
    <div className="max-w-md mx-auto px-4 py-16 text-center">
      <div className="poster-card rounded-sm p-8">
        <p className="wanted-stamp text-4xl mb-4">WANTED</p>
        <h1 className="font-display text-2xl text-ink dark:text-saloon-text mb-2">Page Not Found</h1>
        <p className="text-sm text-ink/60 dark:text-saloon-muted mb-6">This outlaw has left town.</p>
        <Link href="/" className="inline-flex items-center gap-2 px-6 py-2.5 bg-rust hover:bg-rust-light text-parchment-light font-display text-sm tracking-wider rounded shadow-md transition-colors">🤠 Back to the Wall</Link>
      </div>
    </div>
  );
}
