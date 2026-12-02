/**
 * Dashboard segment layout. The loading overlay and the small-screen notice were removed (mobile-guidance §3–4):
 * loading is now shown per panel, and phones get no banner.
 */

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
