import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

interface StepCardProps {
  step: number;
  title: string;
  /** A finished step shows a tick instead of its number. */
  isDone: boolean;
  /** Short text on the right of the heading, e.g. the chosen date. */
  hint?: string;
  children: ReactNode;
}

/** A card for one numbered step of the booking flow. */
export function StepCard({ step, title, isDone, hint, children }: StepCardProps) {
  return (
    <section className="card">
      <header className="step-header">
        <span className={`step-number${isDone ? ' done' : ''}`} aria-hidden>
          {isDone ? <Check size={16} strokeWidth={3} /> : step}
        </span>
        <h2>
          <span className="visually-hidden">Step {step}: </span>
          {title}
        </h2>
        {hint && <span className="step-hint">{hint}</span>}
      </header>
      {children}
    </section>
  );
}
