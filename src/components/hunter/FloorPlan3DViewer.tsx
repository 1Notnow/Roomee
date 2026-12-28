import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Maximize2,
  Moon,
  RotateCcw,
  Ruler,
  Sparkles,
  Sun,
  Tag,
  Video,
  X,
  Lock,
  MapPin,
} from 'lucide-react';
import type { Property } from '../../types/index.ts';
import {
  generatePropertyFloorPlan,
  type FloorFinishType,
  type FloorPlanBlueprint,
  type FloorPlanFurnitureSpec,
  type FloorPlanRoom,
} from '../../utils/floorPlanGenerator.ts';

export type CameraPresetMode = 'iso' | 'top' | 'walkthrough';
export type LightingMood = 'daylight' | 'evening';

interface FloorPlan3DViewerProps {
  property: Property;
  initialRoomId?: string | null;
  compact?: boolean;
  onExpandFull?: () => void;
  onBookVirtualTour?: () => void;
  onRoomSelected?: (room: FloorPlanRoom | null) => void;
}

interface FloorPlan3DModalProps {
  property: Property;
  initialRoomId?: string | null;
  onClose: () => void;
  onBookVirtualTour?: (property: Property) => void;
  onBookInPerson?: (property: Property) => void;
}

const _projVec = new THREE.Vector3();

function createProceduralFinishTexture(
  kind: FloorFinishType,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (kind === 'oak_parquet') {
      ctx.fillStyle = '#c89b6e';
      ctx.fillRect(0, 0, size, size);
      const plankH = 32;
      for (let row = 0; row < size / plankH; row++) {
        const y = row * plankH;
        const shift = (row % 2) * 64;
        for (let col = -1; col < 3; col++) {
          const x = col * 128 + shift;
          const shade = ((row * 7 + col * 13) % 5) - 2;
          ctx.fillStyle = `rgb(${196 + shade * 4}, ${150 + shade * 3}, ${105 + shade * 3})`;
          ctx.fillRect(x, y, 126, plankH - 2);
          ctx.fillStyle = 'rgba(92, 58, 28, 0.12)';
          for (let g = 4; g < plankH - 4; g += 6) {
            ctx.fillRect(x + 4, y + g, 118, 1);
          }
          ctx.strokeStyle = 'rgba(78, 52, 26, 0.25)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, y, 126, plankH - 2);
        }
      }
    } else if (kind === 'porcelain_tile') {
      ctx.fillStyle = '#e5eaef';
      ctx.fillRect(0, 0, size, size);
      const step = 64;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          const tone = 228 + ((r + c) % 2 === 0 ? 5 : -3);
          ctx.fillStyle = `rgb(${tone}, ${tone + 3}, ${tone + 7})`;
          ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
        }
      }
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }
    } else if (kind === 'terrazzo') {
      ctx.fillStyle = '#dde3ea';
      ctx.fillRect(0, 0, size, size);
      const chips = ['#64748b', '#94a3b8', '#0f766e', '#d97706', '#ffffff'];
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = chips[i % chips.length];
        const rx = (i * 53) % size;
        const ry = (i * 97) % size;
        const rw = 2 + (i % 5);
        ctx.fillRect(rx, ry, rw, rw);
      }
    } else if (kind === 'outdoor_deck') {
      ctx.fillStyle = '#9c7853';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 24) {
        ctx.fillStyle = y % 48 === 0 ? '#a8825b' : '#96714d';
        ctx.fillRect(0, y, size, 21);
        ctx.fillStyle = '#473623';
        ctx.fillRect(0, y + 21, size, 3);
      }
    } else {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.05)';
      for (let y = 0; y < size; y += 8) {
        ctx.fillRect(0, y, size, 2);
      }
      for (let x = 0; x < size; x += 8) {
        ctx.fillRect(x, 0, 2, size);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = Math.min(8, maxAnisotropy || 1);
  tex.needsUpdate = true;
  return tex;
}

function buildCompositeFurniture(
  spec: FloorPlanFurnitureSpec,
  roomId: string,
  mats: {
    oak: THREE.MeshStandardMaterial;
    walnut: THREE.MeshStandardMaterial;
    fabricTeal: THREE.MeshStandardMaterial;
    fabricSand: THREE.MeshStandardMaterial;
    linen: THREE.MeshStandardMaterial;
    ceramic: THREE.MeshStandardMaterial;
    granite: THREE.MeshStandardMaterial;
    chrome: THREE.MeshStandardMaterial;
    screen: THREE.MeshStandardMaterial;
    foliage: THREE.MeshStandardMaterial;
    rug: THREE.MeshStandardMaterial;
  }
): THREE.Group {
  const group = new THREE.Group();
  const s = spec.scale ?? 1;

  const box = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.userData.roomId = roomId;
    group.add(mesh);
    return mesh;
  };

  const cyl = (
    rTop: number,
    rBot: number,
    h: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number
  ) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 16), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.roomId = roomId;
    group.add(mesh);
    return mesh;
  };

  if (spec.kind === 'sofa_set') {
    // Area rug beneath lounge
    box(2.5, 0.02, 1.85, mats.rug, 0, 0.02, -0.25, false);
    // Sofa base & back
    box(2.15, 0.34, 0.85, mats.fabricTeal, 0, 0.2, 0.2);
    box(2.15, 0.42, 0.18, mats.fabricTeal, 0, 0.52, 0.53);
    box(0.16, 0.36, 0.82, mats.fabricTeal, -1.0, 0.44, 0.2);
    box(0.16, 0.36, 0.82, mats.fabricTeal, 1.0, 0.44, 0.2);
    // Accent cushions
    box(0.42, 0.28, 0.14, mats.fabricSand, -0.58, 0.5, 0.36);
    box(0.42, 0.28, 0.14, mats.fabricSand, 0.58, 0.5, 0.36);
    // Coffee table + tray
    box(1.1, 0.05, 0.62, mats.walnut, 0, 0.34, -0.68);
    box(0.05, 0.31, 0.05, mats.chrome, -0.46, 0.16, -0.92);
    box(0.05, 0.31, 0.05, mats.chrome, 0.46, 0.16, -0.92);
    box(0.05, 0.31, 0.05, mats.chrome, -0.46, 0.16, -0.44);
    box(0.05, 0.31, 0.05, mats.chrome, 0.46, 0.16, -0.44);
    cyl(0.12, 0.12, 0.03, mats.ceramic, 0.1, 0.38, -0.68);
  } else if (spec.kind === 'bed_queen' || spec.kind === 'bed_single') {
    const bw = spec.kind === 'bed_queen' ? 1.62 : 1.12;
    const bl = 2.02;
    // Wooden platform
    box(bw + 0.1, 0.22, bl + 0.08, mats.walnut, 0, 0.12, 0);
    // Headboard
    box(bw + 0.14, 0.88, 0.1, mats.fabricSand, 0, 0.46, -bl / 2);
    // Crisp mattress & duvet
    box(bw, 0.2, bl, mats.linen, 0, 0.32, 0);
    box(bw + 0.02, 0.12, bl * 0.64, mats.fabricTeal, 0, 0.39, 0.32);
    // Pillows
    if (spec.kind === 'bed_queen') {
      box(0.62, 0.14, 0.4, mats.ceramic, -0.4, 0.46, -0.68);
      box(0.62, 0.14, 0.4, mats.ceramic, 0.4, 0.46, -0.68);
      // Nightstands
      box(0.42, 0.44, 0.38, mats.oak, -bw / 2 - 0.34, 0.22, -bl / 2 + 0.24);
      box(0.42, 0.44, 0.38, mats.oak, bw / 2 + 0.34, 0.22, -bl / 2 + 0.24);
      cyl(0.1, 0.12, 0.2, mats.fabricSand, -bw / 2 - 0.34, 0.56, -bl / 2 + 0.24);
    } else {
      box(0.66, 0.14, 0.4, mats.ceramic, 0, 0.46, -0.68);
      box(0.4, 0.42, 0.38, mats.oak, bw / 2 + 0.3, 0.21, -bl / 2 + 0.24);
    }
  } else if (spec.kind === 'kitchen_counter') {
    // Lower cabinets + granite worktop
    box(2.35, 0.84, 0.64, mats.oak, -0.25, 0.42, 0);
    box(2.4, 0.06, 0.68, mats.granite, -0.25, 0.87, 0);
    // Ceramic sink basin & faucet
    box(0.56, 0.03, 0.42, mats.ceramic, -0.7, 0.91, 0);
    cyl(0.025, 0.025, 0.22, mats.chrome, -0.7, 1.0, -0.18);
    // 4-burner glass cooktop
    box(0.62, 0.025, 0.46, mats.screen, 0.25, 0.91, 0);
    // Fridge tower at end
    box(0.68, 1.72, 0.66, mats.chrome, 1.32, 0.86, 0);
  } else if (spec.kind === 'dining_set') {
    box(1.42, 0.06, 0.88, mats.oak, 0, 0.74, 0);
    box(0.06, 0.72, 0.06, mats.walnut, -0.6, 0.36, -0.34);
    box(0.06, 0.72, 0.06, mats.walnut, 0.6, 0.36, -0.34);
    box(0.06, 0.72, 0.06, mats.walnut, -0.6, 0.36, 0.34);
    box(0.06, 0.72, 0.06, mats.walnut, 0.6, 0.36, 0.34);
    // 4 chairs
    const chairOffsets = [
      [-0.35, -0.62, 0],
      [0.35, -0.62, 0],
      [-0.35, 0.62, 1],
      [0.35, 0.62, 1],
    ];
    for (const [cx, cz, side] of chairOffsets) {
      box(0.38, 0.05, 0.38, mats.fabricSand, cx, 0.44, cz);
      box(0.38, 0.4, 0.05, mats.walnut, cx, 0.66, cz + (side === 0 ? -0.17 : 0.17));
      box(0.34, 0.42, 0.34, mats.walnut, cx, 0.21, cz);
    }
  } else if (spec.kind === 'bath_suite') {
    // Walk-in glass shower stall
    box(0.92, 0.06, 0.92, mats.ceramic, -0.5, 0.04, -0.3, false);
    box(0.03, 1.85, 0.9, mats.screen, -0.05, 0.95, -0.3, false);
    cyl(0.08, 0.08, 0.04, mats.chrome, -0.5, 1.85, -0.65);
    // Toilet bowl & cistern
    box(0.38, 0.42, 0.18, mats.ceramic, 0.55, 0.55, -0.55);
    cyl(0.2, 0.16, 0.38, mats.ceramic, 0.55, 0.2, -0.32);
    // Floating vanity
    box(0.84, 0.48, 0.46, mats.walnut, 0.22, 0.54, 0.52);
    cyl(0.2, 0.18, 0.12, mats.ceramic, 0.22, 0.84, 0.52);
  } else if (spec.kind === 'work_desk') {
    box(1.28, 0.05, 0.62, mats.walnut, 0, 0.74, 0);
    box(0.05, 0.72, 0.55, mats.chrome, -0.56, 0.36, 0);
    box(0.05, 0.72, 0.55, mats.chrome, 0.56, 0.36, 0);
    // Monitor
    box(0.56, 0.34, 0.04, mats.screen, 0, 1.02, -0.18);
    box(0.08, 0.14, 0.06, mats.chrome, 0, 0.81, -0.18);
    // Task chair
    cyl(0.22, 0.22, 0.08, mats.fabricTeal, 0, 0.44, 0.48);
    box(0.38, 0.44, 0.06, mats.fabricTeal, 0, 0.68, 0.66);
  } else if (spec.kind === 'wardrobe') {
    box(0.6, 2.05, 1.55, mats.oak, 0, 1.02, 0);
    box(0.03, 1.9, 0.72, mats.linen, 0.3, 1.02, -0.38);
    box(0.03, 1.9, 0.72, mats.linen, 0.3, 1.02, 0.38);
    box(0.03, 0.28, 0.03, mats.chrome, 0.33, 1.0, -0.06);
    box(0.03, 0.28, 0.03, mats.chrome, 0.33, 1.0, 0.06);
  } else if (spec.kind === 'balcony_lounge') {
    // 2 patio chairs + table + plant pot
    box(0.54, 0.42, 0.54, mats.walnut, -0.75, 0.22, 0);
    box(0.52, 0.1, 0.52, mats.fabricSand, -0.75, 0.46, 0);
    box(0.54, 0.42, 0.54, mats.walnut, 0.75, 0.22, 0);
    box(0.52, 0.1, 0.52, mats.fabricSand, 0.75, 0.46, 0);
    cyl(0.28, 0.28, 0.04, mats.granite, 0, 0.46, 0);
    cyl(0.04, 0.06, 0.44, mats.chrome, 0, 0.22, 0);
    // Planter pot with greenery
    cyl(0.22, 0.16, 0.36, mats.ceramic, 1.45, 0.18, 0);
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), mats.foliage);
    bush.position.set(1.45, 0.54, 0);
    bush.castShadow = true;
    bush.userData.roomId = roomId;
    group.add(bush);
  } else if (spec.kind === 'reception_desk') {
    box(2.1, 1.02, 0.65, mats.walnut, 0, 0.51, 0);
    box(2.16, 0.08, 0.74, mats.granite, 0, 1.04, 0);
    box(0.55, 0.34, 0.04, mats.screen, -0.35, 1.24, 0.06);
  }

  group.scale.setScalar(s);
  group.position.set(spec.x, 0, spec.z);
  group.rotation.y = spec.rotationY;
  group.userData.roomId = roomId;
  return group;
}

const Blueprint2DFallback: React.FC<{
  blueprint: FloorPlanBlueprint;
  selectedRoomId: string | null;
  onSelectRoom: (room: FloorPlanRoom) => void;
}> = ({ blueprint, selectedRoomId, onSelectRoom }) => {
  const pad = 1.1;
  const vbW = blueprint.totalWidth + pad * 2;
  const vbH = blueprint.totalDepth + pad * 2;
  const ox = -blueprint.totalWidth / 2 - pad;
  const oz = -blueprint.totalDepth / 2 - pad;

  return (
    <div className="w-full h-full bg-slate-900 flex flex-col items-center justify-center p-3">
      <svg
        viewBox={`${ox} ${oz} ${vbW} ${vbH}`}
        className="w-full h-full max-h-[340px]"
        role="img"
        aria-label={`2D architectural floor plan for ${blueprint.title}`}
      >
        <rect
          x={-blueprint.totalWidth / 2}
          y={-blueprint.totalDepth / 2}
          width={blueprint.totalWidth}
          height={blueprint.totalDepth}
          fill="#0f172a"
          stroke="#475569"
          strokeWidth={0.14}
          rx={0.12}
        />
        {blueprint.rooms.map((rm) => {
          const isSel = selectedRoomId === rm.id;
          return (
            <g
              key={rm.id}
              onClick={() => onSelectRoom(rm)}
              className="cursor-pointer"
            >
              <rect
                x={rm.x - rm.width / 2}
                y={rm.z - rm.depth / 2}
                width={rm.width}
                height={rm.depth}
                fill={isSel ? 'rgba(20, 184, 166, 0.28)' : 'rgba(30, 41, 59, 0.85)'}
                stroke={isSel ? '#2dd4bf' : '#475569'}
                strokeWidth={isSel ? 0.1 : 0.06}
              />
              <text
                x={rm.x}
                y={rm.z - 0.1}
                textAnchor="middle"
                fill="#f8fafc"
                fontSize={0.34}
                fontWeight="700"
              >
                {rm.shortLabel}
              </text>
              <text
                x={rm.x}
                y={rm.z + 0.32}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize={0.24}
              >
                {rm.areaSqm} m²
              </text>
            </g>
          );
        })}
        {blueprint.walls.map((w) => (
          <rect
            key={w.id}
            x={w.x - (w.orientation === 'x' ? w.length / 2 : w.thickness / 2)}
            y={w.z - (w.orientation === 'z' ? w.length / 2 : w.thickness / 2)}
            width={w.orientation === 'x' ? w.length : w.thickness}
            height={w.orientation === 'z' ? w.length : w.thickness}
            fill={w.isExterior ? '#cbd5e1' : '#64748b'}
          />
        ))}
      </svg>
    </div>
  );
};

export const FloorPlan3DViewer: React.FC<FloorPlan3DViewerProps> = ({
  property,
  initialRoomId = null,
  compact = false,
  onExpandFull,
  onBookVirtualTour,
  onRoomSelected,
}) => {
  const blueprint = useMemo(() => generatePropertyFloorPlan(property), [property]);

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(initialRoomId);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetMode>('iso');
  const [wallCutScale, setWallCutScale] = useState<number>(0.92);
  const [lightingMood, setLightingMood] = useState<LightingMood>('daylight');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(false);
  const [webglFailed, setWebglFailed] = useState<boolean>(false);
  const [hoverRoomId, setHoverRoomId] = useState<string | null>(null);

  const selectedRoom = useMemo(
    () => blueprint.rooms.find((r) => r.id === selectedRoomId) || null,
    [blueprint.rooms, selectedRoomId]
  );

  const mountRef = useRef<HTMLDivElement>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer | null;
    scene: THREE.Scene | null;
    camera: THREE.PerspectiveCamera | null;
    controls: OrbitControls | null;
    wallEntries: Array<{
      mesh: THREE.Mesh;
      capMesh: THREE.Mesh;
      baseHeight: number;
    }>;
    roomHighlightMeshes: Map<string, THREE.Mesh>;
    keyLight: THREE.DirectionalLight | null;
    hemiLight: THREE.HemisphereLight | null;
    fillLight: THREE.DirectionalLight | null;
    indoorLights: THREE.PointLight[];
    desiredCamPos: THREE.Vector3 | null;
    desiredTarget: THREE.Vector3 | null;
    isTransitioning: boolean;
    requestRender: (() => void) | null;
  }>({
    renderer: null,
    scene: null,
    camera: null,
    controls: null,
    wallEntries: [],
    roomHighlightMeshes: new Map(),
    keyLight: null,
    hemiLight: null,
    fillLight: null,
    indoorLights: [],
    desiredCamPos: null,
    desiredTarget: null,
    isTransitioning: false,
    requestRender: null,
  });

  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;

  const roomsRef = useRef(blueprint.rooms);
  roomsRef.current = blueprint.rooms;

  const onRoomSelectedRef = useRef(onRoomSelected);
  onRoomSelectedRef.current = onRoomSelected;

  const selectRoom = useCallback(
    (room: FloorPlanRoom | null) => {
      const nextId = room?.id ?? null;
      setSelectedRoomId(nextId);
      onRoomSelectedRef.current?.(room);

      const eng = engineRef.current;
      if (room && eng.camera && eng.controls) {
        const span = Math.max(room.width, room.depth, 3.2);
        eng.desiredTarget = new THREE.Vector3(room.x, 0.35, room.z);
        if (cameraPreset === 'top') {
          eng.desiredCamPos = new THREE.Vector3(room.x, span * 2.25, room.z + 0.01);
        } else if (cameraPreset === 'walkthrough') {
          eng.desiredCamPos = new THREE.Vector3(
            room.x - span * 0.72,
            2.15,
            room.z + span * 0.92
          );
        } else {
          eng.desiredCamPos = new THREE.Vector3(
            room.x + span * 0.95,
            span * 1.15,
            room.z + span * 1.05
          );
        }
        eng.isTransitioning = true;
        eng.requestRender?.();
      }
    },
    [cameraPreset]
  );

  const applyCameraPreset = useCallback(
    (preset: CameraPresetMode) => {
      setCameraPreset(preset);
      const eng = engineRef.current;
      if (!eng.camera || !eng.controls) return;
      const maxSpan = Math.max(blueprint.totalWidth, blueprint.totalDepth, 7);

      if (preset === 'top') {
        eng.desiredTarget = new THREE.Vector3(0, 0, 0);
        eng.desiredCamPos = new THREE.Vector3(0, maxSpan * 1.48, 0.02);
      } else if (preset === 'walkthrough') {
        eng.desiredTarget = new THREE.Vector3(0, 0.85, 0);
        eng.desiredCamPos = new THREE.Vector3(-maxSpan * 0.56, 2.7, maxSpan * 0.68);
      } else {
        eng.desiredTarget = new THREE.Vector3(0, 0.25, 0);
        eng.desiredCamPos = new THREE.Vector3(
          maxSpan * 0.78,
          maxSpan * 0.88,
          maxSpan * 0.9
        );
      }
      eng.isTransitioning = true;
      eng.requestRender?.();
    },
    [blueprint.totalWidth, blueprint.totalDepth]
  );

  const resetCameraView = useCallback(() => {
    setSelectedRoomId(null);
    onRoomSelectedRef.current?.(null);
    applyCameraPreset('iso');
  }, [applyCameraPreset]);

  // Sync wall cutaway slider height without geometry churn
  useEffect(() => {
    const eng = engineRef.current;
    for (const entry of eng.wallEntries) {
      const h = Math.max(0.28, entry.baseHeight * wallCutScale);
      entry.mesh.scale.y = h / entry.baseHeight;
      entry.mesh.position.y = h / 2;
      entry.capMesh.position.y = h + 0.014;
    }
    eng.requestRender?.();
  }, [wallCutScale]);

  // Sync selected/hovered room highlight floor rings
  useEffect(() => {
    const eng = engineRef.current;
    eng.roomHighlightMeshes.forEach((mesh, rId) => {
      const mat = mesh.material as THREE.MeshBasicMaterial;
      if (rId === selectedRoomId) {
        mat.color.set('#14b8a6');
        mat.opacity = 0.26;
      } else if (rId === hoverRoomId) {
        mat.color.set('#38bdf8');
        mat.opacity = 0.14;
      } else {
        mat.opacity = 0;
      }
    });
    eng.requestRender?.();
  }, [selectedRoomId, hoverRoomId]);

  // Sync Daylight vs Evening mood lighting
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng.scene || !eng.keyLight || !eng.hemiLight || !eng.fillLight) return;

    if (lightingMood === 'evening') {
      eng.scene.background = new THREE.Color('#0f172a');
      eng.keyLight.color.set('#ffd494');
      eng.keyLight.intensity = 1.25;
      eng.hemiLight.color.set('#64748b');
      eng.hemiLight.groundColor.set('#0f172a');
      eng.hemiLight.intensity = 0.65;
      eng.fillLight.intensity = 0.35;
      eng.indoorLights.forEach((pl) => {
        pl.intensity = 3.2;
      });
    } else {
      eng.scene.background = new THREE.Color('#e6edf3');
      eng.keyLight.color.set('#fff6e5');
      eng.keyLight.intensity = 2.05;
      eng.hemiLight.color.set('#bae6fd');
      eng.hemiLight.groundColor.set('#475569');
      eng.hemiLight.intensity = 0.88;
      eng.fillLight.intensity = 0.55;
      eng.indoorLights.forEach((pl) => {
        pl.intensity = 0.6;
      });
    }
    eng.requestRender?.();
  }, [lightingMood]);

  // Main Three.js Scene Lifecycle
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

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
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const initW = Math.max(1, mount.clientWidth);
    const initH = Math.max(1, mount.clientHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.replaceChildren();
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#e6edf3');

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.15, 160);
    const maxSpan = Math.max(blueprint.totalWidth, blueprint.totalDepth, 7);
    camera.position.set(maxSpan * 0.78, maxSpan * 0.88, maxSpan * 0.9);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.6;
    controls.maxDistance = maxSpan * 2.8;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.target.set(0, 0.25, 0);
    controls.update();

    // Lighting
    const hemiLight = new THREE.HemisphereLight('#bae6fd', '#475569', 0.88);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff6e5', 2.05);
    keyLight.position.set(maxSpan * 0.9, maxSpan * 1.3, maxSpan * 0.75);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = maxSpan * 4;
      const d = maxSpan * 0.85;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#dbeafe', 0.55);
    fillLight.position.set(-maxSpan * 0.8, maxSpan * 0.7, -maxSpan * 0.7);
    scene.add(fillLight);

    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];
    const disposableTexs: THREE.Texture[] = [];

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const finishTextures: Record<FloorFinishType, THREE.CanvasTexture> = {
      oak_parquet: createProceduralFinishTexture('oak_parquet', maxAniso),
      porcelain_tile: createProceduralFinishTexture('porcelain_tile', maxAniso),
      terrazzo: createProceduralFinishTexture('terrazzo', maxAniso),
      outdoor_deck: createProceduralFinishTexture('outdoor_deck', maxAniso),
      acoustic_carpet: createProceduralFinishTexture('acoustic_carpet', maxAniso),
    };
    Object.values(finishTextures).forEach((t) => disposableTexs.push(t));

    // Shared PBR materials
    const slabMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.75, metalness: 0.05 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.82, metalness: 0.08 });
    const extWallMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72, metalness: 0.02 });
    const intWallMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.78, metalness: 0.02 });
    const wallCapMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6, metalness: 0.1 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.44,
    });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.35, metalness: 0.7 });
    const doorWoodMat = new THREE.MeshStandardMaterial({ color: '#785032', roughness: 0.55, metalness: 0.05 });
    const swingArcMat = new THREE.MeshBasicMaterial({
      color: '#0f766e',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    const furnitureMats = {
      oak: new THREE.MeshStandardMaterial({ color: '#c49566', roughness: 0.52, metalness: 0.04 }),
      walnut: new THREE.MeshStandardMaterial({ color: '#6b472b', roughness: 0.48, metalness: 0.05 }),
      fabricTeal: new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.86, metalness: 0.0 }),
      fabricSand: new THREE.MeshStandardMaterial({ color: '#e7dfd3', roughness: 0.88, metalness: 0.0 }),
      linen: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.9, metalness: 0.0 }),
      ceramic: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.18, metalness: 0.05 }),
      granite: new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.28, metalness: 0.15 }),
      chrome: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.22, metalness: 0.82 }),
      screen: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.14, metalness: 0.35 }),
      foliage: new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.76, metalness: 0.0 }),
      rug: new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.94, metalness: 0.0 }),
    };

    disposableMats.push(
      slabMat,
      plinthMat,
      extWallMat,
      intWallMat,
      wallCapMat,
      glassMat,
      frameMat,
      doorWoodMat,
      swingArcMat,
      ...Object.values(furnitureMats)
    );

    // 1. Contact Ground Grid & Architectural Plinth
    const grid = new THREE.GridHelper(maxSpan * 2.5, Math.round(maxSpan * 2.5), '#94a3b8', '#cbd5e1');
    grid.position.y = -0.27;
    scene.add(grid);

    const plinthGeo = new THREE.BoxGeometry(blueprint.totalWidth + 1.1, 0.2, blueprint.totalDepth + 1.1);
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.17;
    plinth.receiveShadow = true;
    scene.add(plinth);
    disposableGeos.push(plinthGeo);

    const slabGeo = new THREE.BoxGeometry(blueprint.totalWidth + 0.24, 0.1, blueprint.totalDepth + 0.24);
    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.y = -0.04;
    slab.receiveShadow = true;
    scene.add(slab);
    disposableGeos.push(slabGeo);

    // 2. Rooms, Floor Finishes & Clickable Highlight Overlays
    const pickTargets: THREE.Object3D[] = [];
    const roomHighlightMeshes = new Map<string, THREE.Mesh>();
    const indoorLights: THREE.PointLight[] = [];

    blueprint.rooms.forEach((rm, idx) => {
      const floorMat = new THREE.MeshStandardMaterial({
        map: finishTextures[rm.floorFinish],
        roughness: rm.floorFinish === 'porcelain_tile' ? 0.34 : 0.65,
        metalness: 0.04,
      });
      const floorGeo = new THREE.BoxGeometry(rm.width, 0.024, rm.depth);
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.set(rm.x, 0.012, rm.z);
      floorMesh.receiveShadow = true;
      floorMesh.userData.roomId = rm.id;
      scene.add(floorMesh);
      pickTargets.push(floorMesh);
      disposableGeos.push(floorGeo);
      disposableMats.push(floorMat);

      // Interactive highlight plane just above floor
      const hiGeo = new THREE.PlaneGeometry(rm.width - 0.14, rm.depth - 0.14);
      const hiMat = new THREE.MeshBasicMaterial({
        color: '#14b8a6',
        transparent: true,
        opacity: 0,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const hiMesh = new THREE.Mesh(hiGeo, hiMat);
      hiMesh.rotation.x = -Math.PI / 2;
      hiMesh.position.set(rm.x, 0.028, rm.z);
      hiMesh.userData.roomId = rm.id;
      scene.add(hiMesh);
      roomHighlightMeshes.set(rm.id, hiMesh);
      disposableGeos.push(hiGeo);
      disposableMats.push(hiMat);

      // Furniture inside room
      rm.furniture.forEach((f) => {
        const fg = buildCompositeFurniture(f, rm.id, furnitureMats);
        scene.add(fg);
        pickTargets.push(fg);
        fg.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            disposableGeos.push((obj as THREE.Mesh).geometry);
          }
        });
      });

      // Subtle warm indoor light (no shadows for performance)
      if (idx < 3 && rm.category !== 'balcony') {
        const pt = new THREE.PointLight('#ffe7be', 0.6, 8);
        pt.position.set(rm.x, blueprint.wallHeight - 0.35, rm.z);
        scene.add(pt);
        indoorLights.push(pt);
      }
    });

    // 3. Architectural Walls (with Top Cut Cap)
    const wallEntries: Array<{ mesh: THREE.Mesh; capMesh: THREE.Mesh; baseHeight: number }> = [];
    blueprint.walls.forEach((w) => {
      const geoW = w.orientation === 'x' ? w.length : w.thickness;
      const geoD = w.orientation === 'z' ? w.length : w.thickness;
      const baseH = blueprint.wallHeight;
      const wallGeo = new THREE.BoxGeometry(geoW, baseH, geoD);
      const wallMesh = new THREE.Mesh(wallGeo, w.isExterior ? extWallMat : intWallMat);
      wallMesh.position.set(w.x, baseH / 2, w.z);
      wallMesh.castShadow = !isSoftwareGl;
      wallMesh.receiveShadow = true;
      scene.add(wallMesh);
      disposableGeos.push(wallGeo);

      const capGeo = new THREE.BoxGeometry(geoW + 0.01, 0.028, geoD + 0.01);
      const capMesh = new THREE.Mesh(capGeo, wallCapMat);
      capMesh.position.set(w.x, baseH + 0.014, w.z);
      scene.add(capMesh);
      disposableGeos.push(capGeo);

      wallEntries.push({ mesh: wallMesh, capMesh, baseHeight: baseH });
    });

    // 4. Glazed Window Bays
    blueprint.windows.forEach((win) => {
      const wX = win.orientation === 'x' ? win.length : 0.24;
      const wZ = win.orientation === 'z' ? win.length : 0.24;
      const paneGeo = new THREE.BoxGeometry(wX, 1.35, wZ);
      const pane = new THREE.Mesh(paneGeo, glassMat);
      pane.position.set(win.x, 1.48, win.z);
      scene.add(pane);

      const sillGeo = new THREE.BoxGeometry(wX + 0.08, 0.08, wZ + 0.08);
      const sill = new THREE.Mesh(sillGeo, frameMat);
      sill.position.set(win.x, 0.78, win.z);
      scene.add(sill);

      const header = new THREE.Mesh(sillGeo, frameMat);
      header.position.set(win.x, 2.18, win.z);
      scene.add(header);
      disposableGeos.push(paneGeo, sillGeo);
    });

    // 5. Doorways & Architectural Swing Arcs
    blueprint.doorways.forEach((door) => {
      const leafGeo = new THREE.BoxGeometry(door.width, 2.08, 0.05);
      const leafMesh = new THREE.Mesh(leafGeo, doorWoodMat);
      const pivot = new THREE.Group();
      pivot.position.set(
        door.x - (door.orientation === 'x' ? door.width / 2 : 0),
        0,
        door.z - (door.orientation === 'z' ? door.width / 2 : 0)
      );
      leafMesh.position.set(door.width / 2, 1.04, 0);
      pivot.add(leafMesh);
      const baseAngle = door.orientation === 'z' ? -Math.PI / 2 : 0;
      pivot.rotation.y = baseAngle + (door.swingDir === -1 ? -0.55 : 0.55);
      scene.add(pivot);
      disposableGeos.push(leafGeo);

      const arcGeo = new THREE.RingGeometry(door.width - 0.04, door.width, 20, 1, 0, Math.PI / 2);
      const arcMesh = new THREE.Mesh(arcGeo, swingArcMat);
      arcMesh.rotation.x = -Math.PI / 2;
      arcMesh.rotation.z = door.orientation === 'x' ? 0 : Math.PI / 2;
      arcMesh.position.set(
        door.x - (door.orientation === 'x' ? door.width / 2 : 0),
        0.025,
        door.z - (door.orientation === 'z' ? door.width / 2 : 0)
      );
      scene.add(arcMesh);
      disposableGeos.push(arcGeo);
    });

    engineRef.current = {
      renderer,
      scene,
      camera,
      controls,
      wallEntries,
      roomHighlightMeshes,
      keyLight,
      hemiLight,
      fillLight,
      indoorLights,
      desiredCamPos: null,
      desiredTarget: null,
      isTransitioning: false,
      requestRender: null,
    };

    // Apply initial wallCutScale immediately
    wallEntries.forEach((entry) => {
      const h = Math.max(0.28, entry.baseHeight * wallCutScale);
      entry.mesh.scale.y = h / entry.baseHeight;
      entry.mesh.position.y = h / 2;
      entry.capMesh.position.y = h + 0.014;
    });

    // Render loop + projection update
    let rafId = 0;
    let pollTimerId = 0;
    let pending = false;
    let renderScheduled = false;
    let lastTickMs = performance.now();

    const updateRoomLabelPositions = () => {
      const rect = renderer.domElement.getBoundingClientRect();
      const show = showLabelsRef.current;
      for (const rm of roomsRef.current) {
        const el = labelRefs.current[rm.id];
        if (!el) continue;
        if (!show || rect.width < 10) {
          el.style.display = 'none';
          continue;
        }
        _projVec.set(rm.x, 0.42, rm.z).project(camera);
        if (_projVec.z > 1) {
          el.style.display = 'none';
          continue;
        }
        const sx = (_projVec.x * 0.5 + 0.5) * rect.width;
        const sy = (-_projVec.y * 0.5 + 0.5) * rect.height;
        if (sx < 12 || sx > rect.width - 12 || sy < 16 || sy > rect.height - 16) {
          el.style.display = 'none';
          continue;
        }
        el.style.display = 'flex';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    };

    const scheduleRender = () => {
      if (renderScheduled) {
        pending = true;
        return;
      }
      renderScheduled = true;
      rafId = requestAnimationFrame(render);
    };

    const afterDraw = () => {
      if (!isSoftwareGl) {
        renderScheduled = false;
        if (pending) {
          pending = false;
          scheduleRender();
        }
        return;
      }
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        pollTimerId = window.setTimeout(() => {
          renderScheduled = false;
          if (pending) {
            pending = false;
            scheduleRender();
          }
        }, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.SIGNALED) {
          gl.deleteSync(sync);
          renderScheduled = false;
          if (pending) {
            pending = false;
            scheduleRender();
          }
        } else {
          pollTimerId = window.setTimeout(poll, 4);
        }
      };
      pollTimerId = window.setTimeout(poll, 0);
    };

    const render = () => {
      const now = performance.now();
      const dt = Math.min((now - lastTickMs) / 1000, 0.1);
      lastTickMs = now;

      const eng = engineRef.current;
      let stillAnimating = false;

      if (eng.isTransitioning && eng.desiredCamPos && eng.desiredTarget) {
        const lambda = 7.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, eng.desiredCamPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, eng.desiredCamPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, eng.desiredCamPos.z, lambda, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, eng.desiredTarget.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, eng.desiredTarget.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, eng.desiredTarget.z, lambda, dt);

        if (
          camera.position.distanceTo(eng.desiredCamPos) < 0.03 &&
          controls.target.distanceTo(eng.desiredTarget) < 0.02
        ) {
          camera.position.copy(eng.desiredCamPos);
          controls.target.copy(eng.desiredTarget);
          eng.isTransitioning = false;
        } else {
          stillAnimating = true;
        }
      }

      if (controls.enableDamping) {
        controls.update();
      } else {
        controls.update();
      }

      renderer.render(scene, camera);
      updateRoomLabelPositions();

      if (stillAnimating) {
        pending = true;
      }
      afterDraw();
    };

    engineRef.current.requestRender = scheduleRender;

    const onControlsChange = () => {
      scheduleRender();
    };
    const onControlsStart = () => {
      engineRef.current.isTransitioning = false;
    };
    controls.addEventListener('change', onControlsChange);
    controls.addEventListener('start', onControlsStart);

    // Raycast Click & Hover on Rooms
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const getHitRoomId = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(pickTargets, true);
      for (const h of hits) {
        let cur: THREE.Object3D | null = h.object;
        while (cur) {
          if (typeof cur.userData?.roomId === 'string') {
            return cur.userData.roomId;
          }
          cur = cur.parent;
        }
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.buttons !== 0) return;
      const hitId = getHitRoomId(e.clientX, e.clientY);
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      setHoverRoomId((prev) => (prev === hitId ? prev : hitId));
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6) return;
      const hitId = getHitRoomId(e.clientX, e.clientY);
      if (hitId) {
        const rm = roomsRef.current.find((r) => r.id === hitId) || null;
        if (rm) {
          setSelectedRoomId(rm.id);
          onRoomSelectedRef.current?.(rm);
          const span = Math.max(rm.width, rm.depth, 3.2);
          engineRef.current.desiredTarget = new THREE.Vector3(rm.x, 0.35, rm.z);
          engineRef.current.desiredCamPos = new THREE.Vector3(
            rm.x + span * 0.95,
            span * 1.15,
            rm.z + span * 1.05
          );
          engineRef.current.isTransitioning = true;
          scheduleRender();
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (!cr || cr.width < 10 || cr.height < 10) return;
      camera.aspect = cr.width / cr.height;
      camera.updateProjectionMatrix();
      renderer.setSize(cr.width, cr.height);
      scheduleRender();
    });
    ro.observe(mount);

    // Initial focus if initialRoomId passed
    if (initialRoomId) {
      const initRm = blueprint.rooms.find((r) => r.id === initialRoomId);
      if (initRm) {
        const span = Math.max(initRm.width, initRm.depth, 3.2);
        camera.position.set(initRm.x + span * 0.95, span * 1.15, initRm.z + span * 1.05);
        controls.target.set(initRm.x, 0.35, initRm.z);
        controls.update();
      }
    }

    scheduleRender();

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(pollTimerId);
      ro.disconnect();
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTexs.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
    };
  }, [blueprint, initialRoomId]);

  return (
    <div className="relative w-full h-full bg-slate-900 select-none overflow-hidden">
      {/* Isolated WebGL Mount or 2D Architectural SVG Fallback */}
      {webglFailed ? (
        <Blueprint2DFallback
          blueprint={blueprint}
          selectedRoomId={selectedRoomId}
          onSelectRoom={(rm) => selectRoom(rm)}
        />
      ) : (
        <div ref={mountRef} className="w-full h-full" />
      )}

      {/* Projected 3D Room Pins (No backdrop-blur over WebGL, no pulse dots) */}
      {!webglFailed && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-10">
          {blueprint.rooms.map((rm) => {
            const isSel = selectedRoomId === rm.id;
            return (
              <button
                key={rm.id}
                ref={(el) => {
                  labelRefs.current[rm.id] = el;
                }}
                type="button"
                onClick={() => selectRoom(rm)}
                style={{ display: showLabels ? 'flex' : 'none', left: 0, top: 0 }}
                className={`pointer-events-auto absolute items-center gap-1.5 px-2 py-0.5 rounded-lg text-[10px] font-semibold border shadow-md cursor-pointer whitespace-nowrap transition-colors ${
                  isSel
                    ? 'bg-teal-700 border-teal-300 text-white'
                    : 'bg-slate-950/90 border-slate-700 text-slate-100 hover:border-teal-400'
                }`}
              >
                <span>{rm.shortLabel}</span>
                <span className="font-mono text-[9px] text-teal-300 tabular-nums">
                  {rm.areaSqm}m²
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Top-Left Unit Footprint Pill */}
      <div
        className={`absolute ${
          compact ? 'top-14 left-3' : 'top-3 left-3'
        } z-20 pointer-events-none flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700/80 text-[11px] text-slate-100 shadow-lg`}
      >
        <Box className="w-3.5 h-3.5 text-teal-400 shrink-0" />
        <span className="font-semibold">
          {blueprint.totalWidth}m × {blueprint.totalDepth}m
        </span>
        <span className="text-slate-500">·</span>
        <span className="font-mono text-teal-300 tabular-nums">
          {blueprint.totalAreaSqm} m²
        </span>
        <span className="hidden sm:inline text-slate-500">·</span>
        <span className="hidden sm:inline text-slate-300">{blueprint.floorLevelLabel}</span>
      </div>

      {/* Top-Right Compact Action: Expand Full 3D (when embedded) */}
      {compact && onExpandFull && (
        <button
          type="button"
          onClick={onExpandFull}
          className="absolute top-14 right-3 z-20 px-2.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-600 text-white text-[11px] font-semibold flex items-center gap-1.5 shadow-md border border-teal-400/50 cursor-pointer whitespace-nowrap"
        >
          <Maximize2 className="w-3 h-3" />
          <span>Full 3D Plan</span>
        </button>
      )}

      {/* Selected Room Spatial Detail Popover */}
      {selectedRoom && (
        <div
          className={`absolute ${
            compact ? 'bottom-13 left-3 max-w-[260px]' : 'top-14 left-3 max-w-xs'
          } z-25 p-3 rounded-2xl bg-slate-950/95 border border-teal-500/60 text-white shadow-2xl space-y-1.5`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-teal-300 truncate">{selectedRoom.name}</p>
              <p className="text-[11px] font-mono text-slate-300 tabular-nums">
                {selectedRoom.dimensionsLabel} · {selectedRoom.areaSqm} m² ·{' '}
                {selectedRoom.ceilingHeight}m ceil
              </p>
            </div>
            <button
              type="button"
              onClick={() => selectRoom(null)}
              className="text-slate-400 hover:text-white cursor-pointer shrink-0"
              aria-label="Clear selected room"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {!compact && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {selectedRoom.highlights.map((h) => (
                <span
                  key={h}
                  className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-[10px] text-slate-200"
                >
                  {h}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Embedded Compact Controls vs Modal Dock */}
      {compact ? (
        <div className="absolute bottom-2 inset-x-3 z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {blueprint.rooms.map((rm) => (
              <button
                key={rm.id}
                type="button"
                onClick={() => selectRoom(rm)}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                  selectedRoomId === rm.id
                    ? 'bg-teal-700 border-teal-400 text-white'
                    : 'bg-slate-950/90 border-slate-700 text-slate-200 hover:border-teal-400'
                }`}
              >
                {rm.shortLabel}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0 bg-slate-950/90 border border-slate-700 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => applyCameraPreset(cameraPreset === 'top' ? 'iso' : 'top')}
              className={`px-2 py-1 rounded-md text-[10px] font-semibold cursor-pointer ${
                cameraPreset === 'top'
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
              title="Toggle 2D Top-Down / 3D Isometric"
            >
              {cameraPreset === 'top' ? '3D Iso' : '2D Top'}
            </button>
            <button
              type="button"
              onClick={resetCameraView}
              className="p-1 rounded-md text-slate-200 hover:bg-slate-800 cursor-pointer"
              title="Reset camera"
              aria-label="Reset 3D camera"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>
      ) : (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-4xl flex flex-col items-center">
          <button
            type="button"
            onClick={() => setControlsCollapsed((prev) => !prev)}
            className="mb-1.5 px-3 py-1 rounded-t-xl rounded-b-lg bg-slate-950/92 hover:bg-slate-900 border border-slate-700 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 shadow-md cursor-pointer whitespace-nowrap"
          >
            {controlsCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-teal-400" />
                <span>Show 3D Controls</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-teal-400" />
                <span>Hide 3D Controls</span>
              </>
            )}
          </button>

          {!controlsCollapsed && (
            <div className="w-full bg-slate-950/92 border border-slate-800 rounded-2xl p-2.5 sm:p-3 shadow-2xl space-y-2.5 text-white">
              {/* Row 1: Camera Presets + Cutaway + Mood + Labels */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 p-1 rounded-xl">
                  {(
                    [
                      { id: 'iso', label: '3D Isometric' },
                      { id: 'top', label: '2D Plan' },
                      { id: 'walkthrough', label: 'Eye-Level' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyCameraPreset(p.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        cameraPreset === p.id
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Wall Cutaway Height Slider */}
                <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-2.5 py-1.5 rounded-xl">
                  <Layers className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                  <span className="text-[11px] text-slate-300 whitespace-nowrap">Wall Cut</span>
                  <input
                    type="range"
                    min={0.18}
                    max={1}
                    step={0.04}
                    value={wallCutScale}
                    onChange={(e) => setWallCutScale(parseFloat(e.target.value))}
                    aria-label="Wall cutaway height"
                    className="w-20 sm:w-24 accent-teal-500 cursor-pointer"
                  />
                  <span className="text-[10px] font-mono tabular-nums text-teal-300 w-8 text-right">
                    {Math.round(wallCutScale * 100)}%
                  </span>
                </div>

                {/* Toggles & Reset */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowLabels((s) => !s)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                      showLabels
                        ? 'bg-slate-800 border-teal-500/40 text-teal-300'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    <Tag className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Labels</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setLightingMood((m) => (m === 'daylight' ? 'evening' : 'daylight'))
                    }
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    {lightingMood === 'daylight' ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-amber-400" />
                        <span className="hidden sm:inline">Day</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5 text-sky-400" />
                        <span className="hidden sm:inline">Night</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={resetCameraView}
                    className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 hover:bg-slate-800 flex items-center justify-center text-slate-200 cursor-pointer"
                    title="Reset camera (R)"
                    aria-label="Reset camera"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Row 2: Room Focus Chips & Direct Virtual Tour Trigger */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 max-w-full">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0 mr-1">
                    <Ruler className="w-3 h-3 text-teal-400" />
                    Rooms:
                  </span>
                  {blueprint.rooms.map((rm) => (
                    <button
                      key={rm.id}
                      type="button"
                      onClick={() => selectRoom(rm)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap cursor-pointer transition-colors ${
                        selectedRoomId === rm.id
                          ? 'bg-teal-700 border-teal-400 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {rm.shortLabel} ({rm.areaSqm}m²)
                    </button>
                  ))}
                </div>

                {onBookVirtualTour && (
                  <button
                    type="button"
                    onClick={onBookVirtualTour}
                    className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Book Live Virtual Tour</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const FloorPlan3DModal: React.FC<FloorPlan3DModalProps> = ({
  property,
  initialRoomId = null,
  onClose,
  onBookVirtualTour,
  onBookInPerson,
}) => {
  const blueprint = useMemo(() => generatePropertyFloorPlan(property), [property]);
  const isReservedOrOccupied =
    property.status === 'reserved' ||
    property.status === 'occupied' ||
    property.availability_status === 'RESERVED' ||
    property.availability_status === 'OCCUPIED';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/90 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Interactive 3D floor plan of ${property.title}`}
    >
      <div className="w-full max-w-6xl bg-slate-950 text-white rounded-3xl overflow-hidden border border-slate-800 shadow-2xl flex flex-col h-[92vh] max-h-[860px]">
        {/* Header Bar */}
        <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal-400 shrink-0" />
              <h3 className="text-sm sm:text-base font-semibold text-white truncate">
                3D Floor Plan · {property.title} ({blueprint.unitNumber})
              </h3>
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5 truncate">
              <MapPin className="w-3.5 h-3.5 text-teal-400 shrink-0" />
              <span>
                {property.neighborhood}, {property.city}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-mono tabular-nums">
                {blueprint.totalWidth}m × {blueprint.totalDepth}m ({blueprint.totalAreaSqm} m²)
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline text-slate-300">
                Click any room to zoom · Drag to orbit
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isReservedOrOccupied ? (
              <>
                {onBookVirtualTour && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBookVirtualTour(property);
                    }}
                    className="hidden sm:flex px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Book Virtual Tour</span>
                  </button>
                )}
                {onBookInPerson && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBookInPerson(property);
                    }}
                    className="hidden md:flex px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View In-Person</span>
                  </button>
                )}
              </>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 text-slate-400 text-xs font-medium">
                <Lock className="w-3.5 h-3.5" />
                Reserved
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
              aria-label="Close 3D floor plan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive 3D Canvas Stage */}
        <div className="relative flex-1 min-h-[340px]">
          <FloorPlan3DViewer
            property={property}
            initialRoomId={initialRoomId}
            compact={false}
            onBookVirtualTour={
              !isReservedOrOccupied && onBookVirtualTour
                ? () => {
                    onClose();
                    onBookVirtualTour(property);
                  }
                : undefined
            }
          />
        </div>
      </div>
    </div>
  );
};
