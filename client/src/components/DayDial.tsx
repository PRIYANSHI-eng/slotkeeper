import { useEffect, useRef } from 'react';
import type { DayDial as DayDialScene } from '../three/dayDial';
import type { DialSlot } from '../three/dialMath';

interface DayDialProps {
  slots: DialSlot[];
  slotMinutes: number;
  /** The time the dial's shadow points at, in minutes after midnight. */
  pointerMinute: number;
  onSelect?: (id: string) => void;
  onHover?: (id: string | null) => void;
}

/** False in very old browsers and in the test environment, which cannot draw 3D. */
const canDraw3D = typeof WebGLRenderingContext !== 'undefined';

/**
 * The React side of the 3D day dial.
 *
 * The dial is a picture of the day, not a control of its own: it is hidden
 * from screen readers, and every time on it is also a normal button on the
 * page. If 3D is not available the page simply shows no dial.
 */
export function DayDial({ slots, slotMinutes, pointerMinute, onSelect, onHover }: DayDialProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<DayDialScene | null>(null);

  // The newest props, kept where the 3D scene can read them later:
  // when it has finished loading, and whenever a peg is clicked.
  const latest = useRef({ slots, slotMinutes, pointerMinute, onSelect, onHover });
  useEffect(() => {
    latest.current = { slots, slotMinutes, pointerMinute, onSelect, onHover };
  });

  // Create the scene once, when the canvas is on the page.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canDraw3D) return;

    let cancelled = false;

    // three.js is a large library. import() downloads it as a separate file,
    // only now, so the rest of the page does not wait for it.
    import('../three/dayDial')
      .then(({ createDayDial }) => {
        if (cancelled) return;

        const scene = createDayDial(canvas, {
          onSelect: (id) => latest.current.onSelect?.(id),
          onHover: (id) => latest.current.onHover?.(id),
        });
        scene.update(latest.current);
        sceneRef.current = scene;
      })
      .catch(() => {
        // The download failed or the device refused to start 3D.
        // The booking buttons do not depend on the dial, so carry on without it.
      });

    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  // Send every change to the scene.
  useEffect(() => {
    sceneRef.current?.update({ slots, slotMinutes, pointerMinute });
  }, [slots, slotMinutes, pointerMinute]);

  return (
    <div className="dial">
      <canvas ref={canvasRef} aria-hidden="true" />
    </div>
  );
}
