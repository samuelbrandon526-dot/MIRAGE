import { AlertOctagon, AlertTriangle, Info } from 'lucide-react';
import type { Severity } from '@/services/analytics/insights';

export function SeverityIcon({ severity }: { severity: Severity }) {
  if (severity === 'alert') return <AlertOctagon className="text-bad shrink-0" size={22} />;
  if (severity === 'warn') return <AlertTriangle className="text-warn shrink-0" size={22} />;
  return <Info className="text-brand shrink-0" size={22} />;
}
