import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';

const FEEDBACK_MS = 2000;

/** Copies a value to the clipboard and says "Copied" for two seconds. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [isCopied, setIsCopied] = useState(false);

  // Go back to the normal label after a moment; cancel the timer if the button disappears.
  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setIsCopied(true);
    } catch {
      // The browser refused (for example, no permission). The value is still
      // on screen and can be selected by hand, so there is nothing more to do.
    }
  }

  return (
    <button type="button" className="button small" onClick={handleCopy}>
      {isCopied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
      <span aria-live="polite">{isCopied ? 'Copied' : label}</span>
    </button>
  );
}
