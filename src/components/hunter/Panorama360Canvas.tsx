import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { ArrowRight, Compass, Info } from 'lucide-react';

export interface PanoramaHotspot {
  id: string;
  yawDeg: number; // 0 - 360
  pitchDeg: number; // -45 to +45
  type: 'nav' | 'info';
  label: string;
  targetRoomId?: string;
  detailTitle?: string;
  detailBody?: string;
}

interface Panorama360CanvasProps {
  imageUrl: string;
  fallbackUrl: string;
  roomKey: string;
  initialYaw: number;
  fov: number;
  autoRotate: boolean;
  hotspots: PanoramaHotspot[];
  selectedHotspotId?: string | null;
  onCameraChange?: (yawDeg: number, pitchDeg: number, fovDeg: number) => void;
  onFovChange?: (nextFov: number) => void;
  onUserInteract?: () => void;
  onHotspotClick?: (hotspot: PanoramaHotspot) => void;
  onReadyStateChange?: (ready: boolean) => void;
  resetTrigger?: number;
  targetLookRef?: React.MutableRefObject<{ yawDeg: number; pitchDeg: number } | null>;
}

// Reusable scratch objects to prevent per-frame GC allocation
const _projVec = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _hotspotPos = new THREE.Vector3();

function normalizeYaw(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

function shortestYawDelta(target: number, current: number): number {
  let d = normalizeYaw(target) - normalizeYaw(current);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

function sphericalDegToWorldPoint(yawDeg: number, pitchDeg: number, radius = 420, out = _hotspotPos): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - pitchDeg);
  const theta = THREE.MathUtils.degToRad(yawDeg);
  out.set(
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
  return out;
}

function buildSeamlessEquirectangularCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const outW = 2048;
  const outH = 1024;
  const halfW = outW / 2;
  const topBand = Math.round(outH * 0.14);
  const bottomBand = Math.round(outH * 0.86);
  const midH = bottomBand - topBand;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 1. Paint main spherical middle horizon belt (mirrored 0..180 + 180..360 for seamless loop)
  ctx.drawImage(img, 0, topBand, halfW, midH);
  ctx.save();
  ctx.translate(outW, topBand);
  ctx.scale(-1, 1);
  ctx.drawImage(img, 0, 0, halfW, midH);
  ctx.restore();

  // 2. Extend ceiling band smoothly upward toward zenith
  ctx.save();
  ctx.translate(0, topBand);
  ctx.scale(1, -1);
  ctx.drawImage(canvas, 0, topBand, outW, topBand, 0, 0, outW, topBand);
  ctx.restore();

  const ceilingShade = ctx.createLinearGradient(0, 0, 0, topBand);
  ceilingShade.addColorStop(0, 'rgba(22, 27, 36, 0.35)');
  ceilingShade.addColorStop(1, 'rgba(22, 27, 36, 0)');
  ctx.fillStyle = ceilingShade;
  ctx.fillRect(0, 0, outW, topBand);

  // 3. Extend floor band smoothly downward toward nadir
  ctx.save();
  ctx.translate(0, outH);
  ctx.scale(1, -1);
  ctx.drawImage(canvas, 0, bottomBand - (outH - bottomBand), outW, outH - bottomBand, 0, 0, outW, outH - bottomBand);
  ctx.restore();

  const floorShade = ctx.createLinearGradient(0, bottomBand, 0, outH);
  floorShade.addColorStop(0, 'rgba(15, 23, 42, 0)');
  floorShade.addColorStop(1, 'rgba(15, 23, 42, 0.32)');
  ctx.fillStyle = floorShade;
  ctx.fillRect(0, bottomBand, outW, outH - bottomBand);

  return canvas;
}

export const Panorama360Canvas: React.FC<Panorama360CanvasProps> = ({
  imageUrl,
  fallbackUrl,
  roomKey,
  initialYaw,
  fov,
  autoRotate,
  hotspots,
  selectedHotspotId,
  onCameraChange,
  onFovChange,
  onUserInteract,
  onHotspotClick,
  onReadyStateChange,
  resetTrigger = 0,
  targetLookRef,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const hotspotDomRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const [webglFailed, setWebglFailed] = useState(false);
  const [imageReady, setImageReady] = useState(false);

  // Mutable state refs to decouple WebGL loop from React re-renders
  const camStateRef = useRef({
    yaw: normalizeYaw(initialYaw),
    targetYaw: normalizeYaw(initialYaw),
    pitch: 0,
    targetPitch: 0,
    fov: fov,
    targetFov: fov,
    velocityYaw: 0,
    velocityPitch: 0,
    isDragging: false,
    lastX: 0,
    lastY: 0,
  });

  const propsRef = useRef({
    autoRotate,
    hotspots,
    onCameraChange,
    onFovChange,
    onUserInteract,
    onReadyStateChange,
  });
  propsRef.current = {
    autoRotate,
    hotspots,
    onCameraChange,
    onFovChange,
    onUserInteract,
    onReadyStateChange,
  };

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer | null;
    scene: THREE.Scene | null;
    camera: THREE.PerspectiveCamera | null;
    mesh: THREE.Mesh | null;
    material: THREE.MeshBasicMaterial | null;
    activeTexture: THREE.CanvasTexture | null;
    isSoftwareGl: boolean;
    requestRender: (() => void) | null;
  }>({
    renderer: null,
    scene: null,
    camera: null,
    mesh: null,
    material: null,
    activeTexture: null,
    isSoftwareGl: false,
    requestRender: null,
  });

  // Sync external FOV prop changes (e.g., zoom buttons) into smooth targetFov
  useEffect(() => {
    camStateRef.current.targetFov = fov;
    sceneRefs.current.requestRender?.();
  }, [fov]);

  // Reset camera heading on room change or explicit reset
  useEffect(() => {
    const cs = camStateRef.current;
    cs.yaw = normalizeYaw(initialYaw);
    cs.targetYaw = normalizeYaw(initialYaw);
    cs.pitch = 0;
    cs.targetPitch = 0;
    cs.velocityYaw = 0;
    cs.velocityPitch = 0;
    sceneRefs.current.requestRender?.();
  }, [roomKey, initialYaw, resetTrigger]);

  // Initialize Three.js WebGLRenderer once
  useEffect(() => {
    const mount = mountRef.current;
    const container = containerRef.current;
    if (!mount || !container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.replaceChildren();
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d16);

    const camera = new THREE.PerspectiveCamera(camStateRef.current.fov, width / height, 0.1, 1200);
    camera.position.set(0, 0, 0);

    // Inverted sphere geometry for seamless 360-degree interior view
    const geometry = new THREE.SphereGeometry(500, 64, 48);
    geometry.scale(-1, 1, 1);

    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.FrontSide,
    });
    const sphereMesh = new THREE.Mesh(geometry, material);
    scene.add(sphereMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let lastTime = performance.now();
    let lastHudSync = 0;

    function afterDraw(cb: () => void) {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(cb, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
          return;
        }
      } catch {
        // Fallback pacing if WebGL2 sync isn't exposed
      }
      frameId = window.setTimeout(cb, 80);
    }

    function updateHotspotsAndCamera(dt: number) {
      const cs = camStateRef.current;

      // Consume scripted look-at preset smoothly if requested
      if (targetLookRef?.current) {
        cs.targetYaw = normalizeYaw(targetLookRef.current.yawDeg);
        cs.targetPitch = THREE.MathUtils.clamp(targetLookRef.current.pitchDeg, -42, 42);
        targetLookRef.current = null;
      }

      if (!cs.isDragging) {
        if (Math.abs(cs.velocityYaw) > 0.02 || Math.abs(cs.velocityPitch) > 0.02) {
          cs.targetYaw = normalizeYaw(cs.targetYaw + cs.velocityYaw);
          cs.targetPitch = THREE.MathUtils.clamp(cs.targetPitch + cs.velocityPitch, -42, 42);
          cs.velocityYaw *= Math.pow(0.06, dt);
          cs.velocityPitch *= Math.pow(0.06, dt);
        } else if (propsRef.current.autoRotate && !isSoftwareGl) {
          cs.targetYaw = normalizeYaw(cs.targetYaw + 6.5 * dt);
        }
      }

      if (isSoftwareGl) {
        cs.yaw = cs.targetYaw;
        cs.pitch = cs.targetPitch;
        cs.fov = cs.targetFov;
      } else {
        const yawDiff = shortestYawDelta(cs.targetYaw, cs.yaw);
        cs.yaw = normalizeYaw(cs.yaw + yawDiff * (1 - Math.exp(-14 * dt)));
        cs.pitch = THREE.MathUtils.damp(cs.pitch, cs.targetPitch, 14, dt);
        cs.fov = THREE.MathUtils.damp(cs.fov, cs.targetFov, 14, dt);
      }

      if (Math.abs(camera.fov - cs.fov) > 0.05) {
        camera.fov = cs.fov;
        camera.updateProjectionMatrix();
      }

      const phi = THREE.MathUtils.degToRad(90 - cs.pitch);
      const theta = THREE.MathUtils.degToRad(cs.yaw);
      camera.lookAt(
        100 * Math.sin(phi) * Math.cos(theta),
        100 * Math.cos(phi),
        100 * Math.sin(phi) * Math.sin(theta)
      );

      // Update projected 3D hotspot DOM overlays cleanly without forcing React state re-renders
      camera.getWorldDirection(_camForward);
      const list = propsRef.current.hotspots;
      for (let i = 0; i < list.length; i++) {
        const hs = list[i];
        const btn = hotspotDomRefs.current[hs.id];
        if (!btn) continue;

        sphericalDegToWorldPoint(hs.yawDeg, hs.pitchDeg, 420, _hotspotPos);
        const dot = _camForward.dot(_projVec.copy(_hotspotPos).normalize());
        if (dot <= 0.12) {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
          continue;
        }

        _projVec.copy(_hotspotPos).project(camera);
        const xPct = ((_projVec.x + 1) / 2) * 100;
        const yPct = ((-_projVec.y + 1) / 2) * 100;

        if (xPct < -8 || xPct > 108 || yPct < 10 || yPct > 86) {
          btn.style.opacity = '0';
          btn.style.pointerEvents = 'none';
        } else {
          btn.style.left = `${xPct.toFixed(2)}%`;
          btn.style.top = `${yPct.toFixed(2)}%`;
          btn.style.opacity = '1';
          btn.style.pointerEvents = 'auto';
        }
      }

      const now = performance.now();
      if (now - lastHudSync > 55) {
        lastHudSync = now;
        propsRef.current.onCameraChange?.(cs.yaw, cs.pitch, cs.fov);
      }
    }

    function needsOngoingMotion(): boolean {
      const cs = camStateRef.current;
      const yawSettled = Math.abs(shortestYawDelta(cs.targetYaw, cs.yaw)) < 0.08;
      const pitchSettled = Math.abs(cs.targetPitch - cs.pitch) < 0.08;
      const fovSettled = Math.abs(cs.targetFov - cs.fov) < 0.08;
      const velSettled = Math.abs(cs.velocityYaw) < 0.03 && Math.abs(cs.velocityPitch) < 0.03;
      const autoSpin = propsRef.current.autoRotate && !isSoftwareGl;
      return cs.isDragging || autoSpin || !yawSettled || !pitchSettled || !fovSettled || !velSettled || Boolean(targetLookRef?.current);
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        const dt = Math.min(0.05, Math.max(0.004, (now - lastTime) / 1000));
        lastTime = now;

        updateHotspotsAndCamera(dt);
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (renderDirty || needsOngoingMotion()) {
            requestRender();
          }
        };

        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    sceneRefs.current = {
      renderer,
      scene,
      camera,
      mesh: sphereMesh,
      material,
      activeTexture: null,
      isSoftwareGl,
      requestRender,
    };

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    const handleContextRestored = () => {
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      for (const entry of entries) {
        const w = Math.max(1, Math.round(entry.contentRect.width));
        const h = Math.max(1, Math.round(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(mount);

    requestRender();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      if (sceneRefs.current.activeTexture) {
        sceneRefs.current.activeTexture.dispose();
      }
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      mount.replaceChildren();
    };
  }, [targetLookRef]);

  // Kick render loop whenever autoRotate turns on
  useEffect(() => {
    sceneRefs.current.requestRender?.();
  }, [autoRotate, hotspots]);

  // Load room panoramic texture onto the Three.js sphere
  useEffect(() => {
    let cancelled = false;
    setImageReady(false);
    propsRef.current.onReadyStateChange?.(false);

    const applyImageTexture = (img: HTMLImageElement) => {
      if (cancelled) return;
      const { material, renderer, requestRender, activeTexture } = sceneRefs.current;
      if (!material || !renderer) {
        setImageReady(true);
        propsRef.current.onReadyStateChange?.(true);
        return;
      }

      const eqCanvas = buildSeamlessEquirectangularCanvas(img);
      const tex = new THREE.CanvasTexture(eqCanvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      tex.needsUpdate = true;

      if (activeTexture) activeTexture.dispose();
      sceneRefs.current.activeTexture = tex;
      material.map = tex;
      material.needsUpdate = true;

      setImageReady(true);
      propsRef.current.onReadyStateChange?.(true);
      requestRender?.();
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => applyImageTexture(img);
    img.onerror = () => {
      if (cancelled) return;
      const fb = new Image();
      fb.onload = () => applyImageTexture(fb);
      fb.src = fallbackUrl;
    };
    img.src = imageUrl;

    return () => {
      cancelled = true;
    };
  }, [imageUrl, fallbackUrl]);

  // Keyboard look-around navigation (Arrows + +/- zoom)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }
      const cs = camStateRef.current;
      if (e.key === 'ArrowLeft') {
        propsRef.current.onUserInteract?.();
        cs.targetYaw = normalizeYaw(cs.targetYaw - 15);
        sceneRefs.current.requestRender?.();
      } else if (e.key === 'ArrowRight') {
        propsRef.current.onUserInteract?.();
        cs.targetYaw = normalizeYaw(cs.targetYaw + 15);
        sceneRefs.current.requestRender?.();
      } else if (e.key === 'ArrowUp') {
        cs.targetPitch = THREE.MathUtils.clamp(cs.targetPitch + 6, -42, 42);
        sceneRefs.current.requestRender?.();
      } else if (e.key === 'ArrowDown') {
        cs.targetPitch = THREE.MathUtils.clamp(cs.targetPitch - 6, -42, 42);
        sceneRefs.current.requestRender?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    propsRef.current.onUserInteract?.();
    const cs = camStateRef.current;
    cs.isDragging = true;
    cs.lastX = e.clientX;
    cs.lastY = e.clientY;
    cs.velocityYaw = 0;
    cs.velocityPitch = 0;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    sceneRefs.current.requestRender?.();
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const cs = camStateRef.current;
    if (!cs.isDragging) return;
    const dx = e.clientX - cs.lastX;
    const dy = e.clientY - cs.lastY;
    cs.lastX = e.clientX;
    cs.lastY = e.clientY;

    const scale = cs.fov / 75;
    const dYaw = -dx * 0.2 * scale;
    const dPitch = dy * 0.16 * scale;

    cs.velocityYaw = dYaw * 0.6;
    cs.velocityPitch = dPitch * 0.5;
    cs.targetYaw = normalizeYaw(cs.targetYaw + dYaw);
    cs.targetPitch = THREE.MathUtils.clamp(cs.targetPitch + dPitch, -42, 42);
    sceneRefs.current.requestRender?.();
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    camStateRef.current.isDragging = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {}
    sceneRefs.current.requestRender?.();
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const cs = camStateRef.current;
    const nextFov = THREE.MathUtils.clamp(cs.targetFov + (e.deltaY > 0 ? 5 : -5), 45, 95);
    cs.targetFov = nextFov;
    propsRef.current.onFovChange?.(Math.round(nextFov));
    sceneRefs.current.requestRender?.();
  }, []);

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      className="relative w-full h-full bg-slate-950 overflow-hidden cursor-grab active:cursor-grabbing touch-none select-none"
    >
      {/* Isolated WebGL mount container (no sibling overlays inside this div) */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Graceful fallback if WebGL2/WebGL is unavailable */}
      {webglFailed && (
        <div className="absolute inset-0 bg-slate-900">
          <img
            src={imageUrl}
            alt="360 room fallback panorama"
            onError={(e) => {
              e.currentTarget.src = fallbackUrl;
            }}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Loading placeholder */}
      {!imageReady && (
        <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center gap-2.5 text-xs text-slate-300 z-10 pointer-events-none">
          <Compass className="w-6 h-6 text-teal-400 animate-spin" />
          <span>Rendering 360-degree room geometry...</span>
        </div>
      )}

      {/* 3D World-to-Screen Projected Hotspots (Updated via refs with zero HUD backdrop-blur over WebGL) */}
      {imageReady &&
        hotspots.map((hs) => {
          const isSelected = selectedHotspotId === hs.id;
          return (
            <button
              key={hs.id}
              ref={(el) => {
                hotspotDomRefs.current[hs.id] = el;
              }}
              type="button"
              onClick={() => onHotspotClick?.(hs)}
              style={{ opacity: 0, pointerEvents: 'none' }}
              className={`-translate-x-1/2 -translate-y-1/2 absolute z-20 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg border transition-transform hover:scale-105 cursor-pointer whitespace-nowrap ${
                hs.type === 'nav'
                  ? 'bg-teal-700 hover:bg-teal-600 text-white border-teal-300/80'
                  : isSelected
                  ? 'bg-teal-900 text-white border-teal-400'
                  : 'bg-slate-900/95 hover:bg-slate-800 text-slate-100 border-slate-600'
              }`}
            >
              {hs.type === 'nav' ? (
                <ArrowRight className="w-3.5 h-3.5 text-teal-200 shrink-0" />
              ) : (
                <Info className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              )}
              <span>{hs.label}</span>
            </button>
          );
        })}
    </div>
  );
};
