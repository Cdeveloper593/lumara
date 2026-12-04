"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import collection from "@/data/collection.json";

const modelPaths: Record<string, string> = {
  crimson: "/models/model-crimson.glb",
  yuzu: "/models/model-yuzu.glb",
  emerald: "/models/model-emerald.glb",
};
const motionQuery = "(prefers-reduced-motion: reduce)";
const prefersReducedMotion = () => window.matchMedia(motionQuery).matches;

function subscribeToMotion(changed: () => void) {
  const preference = window.matchMedia(motionQuery);
  preference.addEventListener("change", changed);
  return () => preference.removeEventListener("change", changed);
}

function disposeModel(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) {
    texture.dispose();
    if (typeof ImageBitmap !== "undefined" && texture.image instanceof ImageBitmap) texture.image.close();
  }
  for (const geometry of geometries) geometry.dispose();
}

function makeEnvironment(renderer: THREE.WebGLRenderer) {
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  try {
    return generator.fromScene(room, 0.04);
  } finally {
    generator.dispose();
    room.dispose();
  }
}

function attachModel(mount: HTMLDivElement, track: HTMLElement, panel: HTMLElement, url: string, index: number) {
  const scene = new THREE.Scene();
  const group = new THREE.Group();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
  const listeners = new AbortController();
  const { signal } = listeners;
  const proximity = new IntersectionObserver(schedule);
  const visibility = new MutationObserver(schedule);
  const size = new ResizeObserver(resize);
  let renderer: THREE.WebGLRenderer | undefined;
  let environment: THREE.WebGLRenderTarget | undefined;
  let frustumHeight = 0;
  let needsSize = true;
  let lastPosition = NaN;
  let frame = 0;
  let stopped = false;
  let dragX = 0;
  let dragY = 0;
  let pointer: number | null = null;
  let lastX = 0;
  let lastY = 0;

  function stop() {
    if (stopped) return;
    stopped = true;
    window.cancelAnimationFrame(frame);
    listeners.abort();
    proximity.disconnect();
    visibility.disconnect();
    size.disconnect();
    if (pointer !== null && mount.hasPointerCapture(pointer)) mount.releasePointerCapture(pointer);
    delete mount.dataset.ready;
    disposeModel(group);
    environment?.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer?.domElement.remove();
  }

  function fail(error: unknown) {
    if (stopped) return;
    mount.dataset.failed = "true";
    console.error(`[LUMARA] Cannot render ${url}. Keeping the PNG poster.`, error);
    stop();
  }

  function init() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.domElement.addEventListener("webglcontextlost", fail, { signal });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(5, 8, 10);
    scene.add(group, key, new THREE.HemisphereLight(0xffffff, 0x756b62, 0.4));
    scene.environmentIntensity = 0.9;

    const manager = new THREE.LoadingManager();
    manager.onError = (resource) => fail(new Error(`Failed to load ${resource}`));
    new GLTFLoader(manager).loadAsync(url).then(({ scene: model }) => {
      if (stopped) return disposeModel(model);
      group.add(model);
      model.updateWorldMatrix(true, true);
      let assembly: THREE.Object3D | undefined;
      model.traverse((node) => { if (/can[ _]assembly/i.test(node.name)) assembly = node; });
      const bounds = new THREE.Box3().setFromObject(assembly ?? model, true);
      frustumHeight = (bounds.max.y - bounds.min.y) / 0.755;
      if (!Number.isFinite(frustumHeight) || frustumHeight <= 0) return fail(new Error("Cannot measure can height"));
      const centre = bounds.getCenter(new THREE.Vector3());
      model.position.sub(centre);
      group.position.y = centre.y;
      camera.position.set(0, centre.y, 100);
      camera.lookAt(0, centre.y, 0);
      schedule();
    }).catch(fail);
  }

  function paint() {
    frame = 0;
    const distance = Math.max(1, track.offsetHeight - window.innerHeight);
    const position = THREE.MathUtils.clamp(-track.getBoundingClientRect().top / distance, 0, 1) * (collection.products.length - 1);
    if (Math.abs(position - index) > 1.6) return;
    try {
      if (!renderer) init();
      if (!renderer || !frustumHeight || !panel.hasAttribute("data-visible")) return;
      if (!needsSize && position === lastPosition) return;
      if (needsSize) {
        const { clientWidth: width, clientHeight: height } = mount;
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.top = frustumHeight / 2;
        camera.bottom = -camera.top;
        camera.right = camera.top * width / height;
        camera.left = -camera.right;
        camera.updateProjectionMatrix();
        needsSize = false;
      }
      if (!environment) {
        environment = makeEnvironment(renderer);
        scene.environment = environment.texture;
      }
      group.rotation.y = (position - index) * Math.PI * 0.9 + dragY;
      group.rotation.x = dragX;
      renderer.render(scene, camera);
      lastPosition = position;
      if (!mount.dataset.ready) mount.dataset.ready = "true";
    } catch (error) {
      fail(error);
    }
  }

  function schedule() {
    if (!stopped && !frame) frame = window.requestAnimationFrame(paint);
  }

  function resize() {
    needsSize = true;
    schedule();
  }

  function pointerDown(event: PointerEvent) {
    if (!mount.dataset.ready || pointer !== null || event.button !== 0) return;
    mount.setPointerCapture(event.pointerId);
    pointer = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
  }

  function pointerMove(event: PointerEvent) {
    if (pointer !== event.pointerId) return;
    const dx = event.movementX || event.clientX - lastX;
    const dy = event.movementY || event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    dragY += dx * 0.01;
    dragX = THREE.MathUtils.clamp(dragX + dy * 0.005, -0.35, 0.35);
    lastPosition = NaN;
    schedule();
  }

  function pointerEnd(event: PointerEvent) {
    if (pointer !== event.pointerId) return;
    pointer = null;
    if (mount.hasPointerCapture(event.pointerId)) mount.releasePointerCapture(event.pointerId);
  }

  delete mount.dataset.failed;
  mount.addEventListener("pointerdown", pointerDown, { signal });
  mount.addEventListener("pointermove", pointerMove, { signal });
  mount.addEventListener("pointerup", pointerEnd, { signal });
  mount.addEventListener("pointercancel", pointerEnd, { signal });
  mount.addEventListener("lostpointercapture", pointerEnd, { signal });
  window.addEventListener("scroll", schedule, { passive: true, signal });
  window.addEventListener("resize", resize, { signal });
  proximity.observe(track);
  visibility.observe(panel, { attributes: true, attributeFilter: ["data-visible"] });
  size.observe(mount);
  schedule();
  return stop;
}

export default function CanModel({ slug, index }: { slug: string; index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reducedMotion = useSyncExternalStore(subscribeToMotion, prefersReducedMotion, () => true);
  useEffect(() => {
    const mount = ref.current;
    const track = mount?.closest<HTMLElement>(".collection");
    const panel = mount?.closest<HTMLElement>("[data-panel]");
    if (!reducedMotion && mount && track && panel) return attachModel(mount, track, panel, modelPaths[slug], index);
  }, [slug, index, reducedMotion]);

  return reducedMotion ? null : <div ref={ref} className="can-model" data-model={slug} aria-hidden="true" />;
}
