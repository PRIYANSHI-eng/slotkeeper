import { CircleAlert, CircleCheck, Info } from 'lucide-react';
import type { ReactNode } from 'react';

interface AlertProps {
  kind: 'error' | 'success' | 'info';
  children: ReactNode;
}

const ICONS = { error: CircleAlert, success: CircleCheck, info: Info };

/** A coloured message box. Errors are announced to screen readers straight away. */
export function Alert({ kind, children }: AlertProps) {
  const Icon = ICONS[kind];

  return (
    <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon size={18} aria-hidden />
      <div>{children}</div>
    </div>
  );
}
