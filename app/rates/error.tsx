'use client';
import { RouteErrorFallback } from '@/components/ui/RouteErrorFallback';
export default function RatesError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <RouteErrorFallback {...props} title="Unable to load Rate Matrix" />;
}
