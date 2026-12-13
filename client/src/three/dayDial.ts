import {
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import {
  angleToPosition,
  blendFactor,
  pegRadius,
  pickFace,
  shortestTurn,
  timeToAngle,
  type DialFace,
  type DialSlot,
  type DialSlotState,
} from './dialMath';

/**
 * The 3D day dial, drawn with three.js.
 *
 * It is a clock face lying flat. Every bookable time is a peg standing where
 * the hour hand would point at that time: free times stand up, taken times
 * lie flat, the chosen time stands tallest. A pointer in the middle works like
 * a sundial: its shadow falls on the chosen time (or on the time now).
 *
 * This file has no React in it. React talks to it through three functions:
 * createDayDial(canvas), dial.update(view) and dial.dispose().
 */

export interface DayDialView {
  slots: DialSlot[];
  slotMinutes: number;
  /** The time the shadow points at, in minutes after midnight. */
  pointerMinute: number;
}

export interface DayDialOptions {
  /** Called with the slot id when a free peg is clicked or tapped. */
  onSelect?: (id: string) => void;
  /** Called when the pointer moves onto a free peg (id) or off it (null). */
  onHover?: (id: string | null) => void;
}

export interface DayDial {
  update: (view: DayDialView) => void;
  dispose: () => void;
}

/* Sizes, in the scene's own units. */
const DISC_RADIUS = 3.2;
const DISC_THICKNESS = 0.3;
const RING_RADIUS = 2.72;
const POINTER_HEIGHT = 1.5;
const FLOOR_DEPTH = 1;
/** Everything inside this distance from the centre must stay on screen. */
const FIT_RADIUS = 3.4;

const PEG_HEIGHT: Record<DialSlotState, number> = { free: 0.5, taken: 0.05, selected: 1.15 };
const HOVER_LIFT = 0.22;
/** A click or tap this close to a peg (in screen pixels) counts as that peg. */
const HIT_DISTANCE = 30;

/** The camera looks down at the dial from the front, from this direction. */
const VIEW_DIRECTION = new Vector3(0, 0.8, 0.6).normalize();

interface Peg {
  id: string;
  state: DialSlotState;
  mesh: Mesh<CylinderGeometry, MeshStandardMaterial>;
  height: number;
  /** Pegs rise one after another when a day appears; this is when this one starts. */
  startsAt: number;
}

interface DialColors {
  face: Color;
  edge: Color;
  ink: Color;
  free: Color;
  taken: Color;
  selected: Color;
}

/** The dial takes its colours from CSS variables, so it follows the light and dark themes. */
function readColors(element: Element): DialColors {
  const style = getComputedStyle(element);
  const read = (name: string, fallback: string) =>
    new Color(style.getPropertyValue(name).trim() || fallback);

  return {
    face: read('--dial-face', '#ffffff'),
    edge: read('--dial-edge', '#d5dbe6'),
    ink: read('--dial-ink', '#151821'),
    free: read('--dial-free', '#2337d6'),
    taken: read('--dial-taken', '#c9cfdb'),
    selected: read('--dial-selected', '#ffb31a'),
  };
}

/** Draws the clock face (hour marks and numbers) on a 2D canvas, used as a texture. */
function drawFace(face: DialFace, colors: DialColors): CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext('2d')!;
  const pixelsPerUnit = size / 2 / DISC_RADIUS;

  context.fillStyle = `#${colors.face.getHexString()}`;
  context.fillRect(0, 0, size, size);

  context.translate(size / 2, size / 2);
  context.fillStyle = `#${colors.ink.getHexString()}`;
  context.strokeStyle = context.fillStyle;
  context.lineWidth = 0.035 * pixelsPerUnit;
  context.lineCap = 'round';
  context.font = `600 ${0.3 * pixelsPerUnit}px "Archivo Variable", system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  // A 24-hour face would be crowded with 24 numbers, so it shows every third.
  const numberEvery = face === 12 ? 1 : 3;

  for (let hour = 0; hour < face; hour += 1) {
    const angle = timeToAngle(hour * 60, face);

    // On this canvas "up" is the far side of the dial, the same as in the scene.
    const markStart = angleToPosition(angle, 2.22 * pixelsPerUnit);
    const markEnd = angleToPosition(angle, 2.34 * pixelsPerUnit);
    context.beginPath();
    context.moveTo(markStart.x, markStart.z);
    context.lineTo(markEnd.x, markEnd.z);
    context.stroke();

    if (hour % numberEvery === 0) {
      const label = face === 12 && hour === 0 ? '12' : String(hour);
      const position = angleToPosition(angle, 1.8 * pixelsPerUnit);
      context.fillText(label, position.x, position.z);
    }
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function createDayDial(canvas: HTMLCanvasElement, options: DayDialOptions = {}): DayDial {
  const holder = canvas.parentElement!;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Renderer, scene, camera ---------- */
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  // Phones report 3 or more; above 2 costs a lot and looks the same.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;

  const scene = new Scene();
  const camera = new PerspectiveCamera(35, 1, 0.1, 60);

  /* ---------- Lights ---------- */
  // Soft light from everywhere, so the shaded sides are never black.
  scene.add(new HemisphereLight('#ffffff', '#aab4d8', 0.85));

  // The "sun": the only light that casts shadows.
  const sun = new DirectionalLight('#ffffff', 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -6;
  sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 6;
  sun.shadow.camera.bottom = -6;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 24;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);

  /* ---------- The dial ---------- */
  let colors = readColors(canvas);
  let face: DialFace = 12;

  // The body of the disc. Its top is at height 0.
  const discGeometry = new CylinderGeometry(DISC_RADIUS, DISC_RADIUS, DISC_THICKNESS, 96);
  const discMaterial = new MeshStandardMaterial({ color: colors.edge, roughness: 0.9 });
  const disc = new Mesh(discGeometry, discMaterial);
  disc.position.y = -DISC_THICKNESS / 2;
  disc.castShadow = true;
  scene.add(disc);

  // The printed face: a flat circle just above the disc, carrying the drawn texture.
  const faceGeometry = new CircleGeometry(DISC_RADIUS - 0.04, 96);
  const faceMaterial = new MeshStandardMaterial({ map: drawFace(face, colors), roughness: 0.95 });
  faceMaterial.map!.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const faceMesh = new Mesh(faceGeometry, faceMaterial);
  faceMesh.rotation.x = -Math.PI / 2; // lay it flat
  faceMesh.position.y = 0.002;
  faceMesh.receiveShadow = true;
  scene.add(faceMesh);

  // The sundial pointer in the middle.
  // A slim post, slightly wider at the foot. Its shadow is the dial's "hand".
  const pointerGeometry = new CylinderGeometry(0.05, 0.1, POINTER_HEIGHT, 24);
  const pointerMaterial = new MeshStandardMaterial({ color: colors.ink, roughness: 0.6 });
  const pointer = new Mesh(pointerGeometry, pointerMaterial);
  pointer.position.y = POINTER_HEIGHT / 2;
  pointer.castShadow = true;
  scene.add(pointer);

  // An invisible floor below the dial that only shows shadows, so the dial seems to float.
  const floorGeometry = new PlaneGeometry(40, 40);
  const floorMaterial = new ShadowMaterial({ opacity: 0.2 });
  const floor = new Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -FLOOR_DEPTH;
  floor.receiveShadow = true;
  scene.add(floor);

  /* ---------- Pegs ---------- */
  let pegs: Peg[] = [];
  let pegGeometry: CylinderGeometry | null = null;
  /** Describes which pegs exist. When it changes, the pegs are rebuilt. */
  let layoutKey = '';
  let hovered: Peg | null = null;

  function removePegs() {
    for (const peg of pegs) {
      scene.remove(peg.mesh);
      peg.mesh.material.dispose();
    }
    pegGeometry?.dispose();
    pegGeometry = null;
    pegs = [];
    hovered = null;
  }

  function buildPegs(slots: DialSlot[], slotMinutes: number) {
    removePegs();
    if (slots.length === 0) return;

    // One shared shape, one unit tall, standing on its base. Each peg's
    // height is then just its vertical scale.
    const radius = pegRadius(slotMinutes, face, RING_RADIUS);
    pegGeometry = new CylinderGeometry(radius, radius, 1, 28);
    pegGeometry.translate(0, 0.5, 0);

    const now = performance.now() / 1000;

    pegs = slots.map((slot, index) => {
      const material = new MeshStandardMaterial({
        color: colors[slot.state].clone(),
        roughness: 0.5,
      });
      const mesh = new Mesh(pegGeometry!, material);
      const position = angleToPosition(timeToAngle(slot.minuteOfDay, face), RING_RADIUS);
      mesh.position.set(position.x, 0, position.z);
      mesh.scale.y = 0.001;
      mesh.castShadow = true;
      scene.add(mesh);

      return { id: slot.id, state: slot.state, mesh, height: 0, startsAt: now + index * 0.035 };
    });
  }

  /* ---------- The shadow ---------- */
  let sunAngle = 0;
  let sunTargetAngle = 0;
  let hasSunAngle = false;

  function placeSun() {
    // The shadow must fall towards the chosen time, so the sun stands on the opposite side.
    const position = angleToPosition(sunAngle + Math.PI, 5.5);
    sun.position.set(position.x, 3.7, position.z);
  }

  /* ---------- Drawing only when something moves ---------- */
  let frame = 0;
  let lastTime = 0;
  let pointerMoved = false;
  let pointerX = 0;
  let pointerY = 0;
  let pointerInside = false;

  function requestFrame() {
    if (frame === 0) frame = requestAnimationFrame(drawFrame);
  }

  /** Moves everything one step towards where it should be. Returns true while something still moves. */
  function step(seconds: number, now: number): boolean {
    const still = reducedMotion.matches;
    const blend = still ? 1 : blendFactor(12, seconds);
    let moving = false;

    for (const peg of pegs) {
      if (!still && now < peg.startsAt) {
        moving = true;
        continue;
      }

      const lift = peg === hovered && peg.state === 'free' ? HOVER_LIFT : 0;
      const targetHeight = PEG_HEIGHT[peg.state] + lift;
      const targetColor = colors[peg.state];
      const color = peg.mesh.material.color;

      peg.height += (targetHeight - peg.height) * blend;
      color.lerp(targetColor, blend);

      const heightLeft = Math.abs(targetHeight - peg.height);
      const colorLeft =
        Math.abs(color.r - targetColor.r) +
        Math.abs(color.g - targetColor.g) +
        Math.abs(color.b - targetColor.b);

      if (heightLeft > 0.002 || colorLeft > 0.004) {
        moving = true;
      } else {
        peg.height = targetHeight;
        color.copy(targetColor);
      }

      peg.mesh.scale.y = Math.max(peg.height, 0.001);
    }

    const turn = shortestTurn(sunAngle, sunTargetAngle);
    if (still || Math.abs(turn) < 0.001) {
      sunAngle = sunTargetAngle;
    } else {
      sunAngle += turn * blendFactor(5, seconds);
      moving = true;
    }
    placeSun();

    return moving;
  }

  function drawFrame(time: number) {
    frame = 0;
    // After a pause the gap can be long; cap it so nothing jumps.
    const seconds = Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    if (pointerMoved) {
      pointerMoved = false;
      updateHover();
    }

    const moving = step(seconds, time / 1000);
    renderer.render(scene, camera);
    if (moving) requestFrame();
  }

  /* ---------- Pointer: hover and click ---------- */
  const projected = new Vector3();

  /** The peg nearest to a point on screen, if one is close enough. */
  function pegNear(clientX: number, clientY: number): Peg | null {
    const box = canvas.getBoundingClientRect();
    let nearest: Peg | null = null;
    let nearestDistance = HIT_DISTANCE;

    for (const peg of pegs) {
      // project() turns a 3D position into screen coordinates from -1 to 1.
      projected.set(peg.mesh.position.x, peg.height / 2, peg.mesh.position.z).project(camera);
      const screenX = box.left + ((projected.x + 1) / 2) * box.width;
      const screenY = box.top + ((1 - projected.y) / 2) * box.height;
      const distance = Math.hypot(screenX - clientX, screenY - clientY);

      if (distance < nearestDistance) {
        nearest = peg;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  function setHovered(peg: Peg | null) {
    if (peg === hovered) return;
    hovered = peg;
    canvas.style.cursor = peg ? 'pointer' : '';
    options.onHover?.(peg ? peg.id : null);
  }

  function updateHover() {
    const peg = pointerInside ? pegNear(pointerX, pointerY) : null;
    // Taken times cannot be chosen, so they do not react.
    setHovered(peg && peg.state !== 'taken' ? peg : null);
  }

  function handlePointerMove(event: PointerEvent) {
    // A finger has no hover; only a mouse or pen does.
    if (event.pointerType === 'touch') return;
    pointerInside = true;
    pointerX = event.clientX;
    pointerY = event.clientY;
    pointerMoved = true;
    requestFrame();
  }

  function handlePointerLeave() {
    pointerInside = false;
    pointerMoved = true;
    requestFrame();
  }

  function handleClick(event: MouseEvent) {
    const peg = pegNear(event.clientX, event.clientY);
    if (peg && peg.state !== 'taken') options.onSelect?.(peg.id);
  }

  canvas.addEventListener('pointermove', handlePointerMove);
  canvas.addEventListener('pointerleave', handlePointerLeave);
  canvas.addEventListener('click', handleClick);

  /* ---------- Size ---------- */
  function resize() {
    const width = holder.clientWidth;
    const height = holder.clientHeight;
    if (width === 0 || height === 0) return;

    renderer.setSize(width, height, false);
    camera.aspect = width / height;

    // Move the camera back until the whole dial fits, whichever side is tighter.
    const verticalAngle = MathUtils.degToRad(camera.fov);
    const horizontalAngle = 2 * Math.atan(Math.tan(verticalAngle / 2) * camera.aspect);
    const distance = FIT_RADIUS / Math.sin(Math.min(verticalAngle, horizontalAngle) / 2);

    camera.position.copy(VIEW_DIRECTION).multiplyScalar(distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    requestFrame();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(holder);
  resize();

  /* ---------- Theme and font ---------- */
  function redrawFace() {
    faceMaterial.map?.dispose();
    faceMaterial.map = drawFace(face, colors);
    faceMaterial.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
    requestFrame();
  }

  function refreshColors() {
    colors = readColors(canvas);
    discMaterial.color.copy(colors.edge);
    pointerMaterial.color.copy(colors.ink);
    redrawFace(); // the pegs fade to their new colours in step()
  }

  // The theme is the data-theme attribute on <html>; redraw when it changes.
  const themeObserver = new MutationObserver(refreshColors);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // The numbers use the page font. If it was still loading, draw them again once it is ready.
  let disposed = false;
  void document.fonts.ready.then(() => {
    if (!disposed) redrawFace();
  });

  /* ---------- What React can call ---------- */
  function update(view: DayDialView) {
    const minutes = view.slots.map((slot) => slot.minuteOfDay);
    const nextFace =
      minutes.length > 0
        ? pickFace(Math.min(...minutes), Math.max(...minutes) + view.slotMinutes)
        : 12;

    if (nextFace !== face) {
      face = nextFace;
      redrawFace();
    }

    const nextLayoutKey = [face, view.slotMinutes, ...view.slots.map((slot) => slot.id)].join('|');

    if (nextLayoutKey !== layoutKey) {
      // A different day: new pegs, which rise one after another.
      layoutKey = nextLayoutKey;
      buildPegs(view.slots, view.slotMinutes);
    } else {
      // The same day: only the states changed (a time was chosen or taken).
      view.slots.forEach((slot, index) => {
        pegs[index].state = slot.state;
      });
    }

    sunTargetAngle = timeToAngle(view.pointerMinute, face);
    if (!hasSunAngle) {
      sunAngle = sunTargetAngle;
      hasSunAngle = true;
    }

    requestFrame();
  }

  function dispose() {
    disposed = true;
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    themeObserver.disconnect();
    canvas.removeEventListener('pointermove', handlePointerMove);
    canvas.removeEventListener('pointerleave', handlePointerLeave);
    canvas.removeEventListener('click', handleClick);

    // three.js does not free GPU memory by itself; every shape, material and texture must be released.
    removePegs();
    discGeometry.dispose();
    discMaterial.dispose();
    faceGeometry.dispose();
    faceMaterial.map?.dispose();
    faceMaterial.dispose();
    pointerGeometry.dispose();
    pointerMaterial.dispose();
    floorGeometry.dispose();
    floorMaterial.dispose();
    renderer.dispose();
    // Give the 3D drawing context back to the browser straight away; it only allows a few.
    renderer.forceContextLoss();
  }

  return { update, dispose };
}
