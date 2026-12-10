import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
} from 'lucide-react';
import type { StatusTone } from '../../types/analytics';

interface StatusIndicatorProps {
  label: string;
  tone?: StatusTone;
  className?: string;
}

const TONE_STYLES: Record<
  StatusTone,
  { text: string; icon: React.ComponentType<{ className?: string }> }
> = {
  neutral: {
    text: 'text-slate-600',
    icon: Clock,
  },
  info: {
    text: 'text-blue-700',
    icon: Info,
  },
  success: {
    text: 'text-emerald-700',
    icon: CheckCircle2,
  },
  warning: {
    text: 'text-amber-700',
    icon: AlertTriangle,
  },
  error: {
    text: 'text-red-700',
    icon: AlertCircle,
  },
};

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  label,
  tone = 'neutral',
  className = '',
}) => {
  const { text, icon: Icon } = TONE_STYLES[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${text} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
