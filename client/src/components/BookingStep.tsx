import type { ReactNode, Ref } from 'react';

interface BookingStepProps {
  step: number;
  title: string;
  /** Short text on the right of the heading, e.g. the chosen date. */
  hint?: string;
  ref?: Ref<HTMLElement>;
  children: ReactNode;
}

/** One step of the booking flow: a heading and whatever belongs to it. */
export function BookingStep({ step, title, hint, ref, children }: BookingStepProps) {
  return (
    <section className="step" ref={ref}>
      <header className="step-header">
        <h2>
          {/* The order matters, so screen readers hear the step number too. */}
          <span className="visually-hidden">Step {step}: </span>
          {title}
        </h2>
        {hint && <span className="step-hint">{hint}</span>}
      </header>
      {children}
    </section>
  );
}
