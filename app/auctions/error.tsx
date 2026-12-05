'use client';
import { RouteErrorFallback } from '@/components/ui/RouteErrorFallback';
export default function AuctionsError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteErrorFallback {...props} title="Unable to load Reverse Auctions" />;
}
