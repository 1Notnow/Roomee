import type { Property } from '../types/index.ts';
import { isCommercialProperty } from './propertyLabels.ts';

export type FloorPlanRoomCategory =
  | 'living'
  | 'kitchen'
  | 'bedroom'
  | 'bath'
  | 'balcony'
  | 'hall'
  | 'office';

export type FloorFinishType =
  | 'oak_parquet'
  | 'porcelain_tile'
  | 'terrazzo'
  | 'outdoor_deck'
  | 'acoustic_carpet';

export type FurnitureKind =
  | 'sofa_set'
  | 'bed_queen'
  | 'bed_single'
  | 'kitchen_counter'
  | 'dining_set'
  | 'bath_suite'
  | 'work_desk'
  | 'wardrobe'
  | 'balcony_lounge'
  | 'reception_desk';

export interface FloorPlanFurnitureSpec {
  id: string;
  kind: FurnitureKind;
  x: number; // world meters (relative to unit center)
  z: number;
  rotationY: number; // radians
  scale?: number;
}

export interface FloorPlanDoorway {
  id: string;
  x: number;
  z: number;
  width: number;
  orientation: 'x' | 'z'; // x = wall runs along X, z = wall runs along Z
  isExterior?: boolean;
  swingDir?: 1 | -1;
}

export interface FloorPlanWindow {
  id: string;
  x: number;
  z: number;
  length: number;
  orientation: 'x' | 'z';
}

export interface FloorPlanWallSegment {
  id: string;
  x: number; // center X
  z: number; // center Z
  length: number;
  thickness: number;
  orientation: 'x' | 'z';
  isExterior: boolean;
  hasWindow?: boolean;
  windowLength?: number;
}

export interface FloorPlanRoom {
  id: string;
  name: string;
  shortLabel: string;
  category: FloorPlanRoomCategory;
  x: number; // center X in meters
  z: number; // center Z in meters
  width: number; // X span in meters
  depth: number; // Z span in meters
  areaSqm: number;
  dimensionsLabel: string;
  ceilingHeight: number;
  floorFinish: FloorFinishType;
  accentHex: string;
  highlights: string[];
  furniture: FloorPlanFurnitureSpec[];
}

export interface FloorPlanBlueprint {
  propertyId: string;
  title: string;
  unitNumber: string;
  layoutKind: 'studio' | '1br' | '2br' | '3br' | 'commercial';
  totalWidth: number;
  totalDepth: number;
  totalAreaSqm: number;
  wallHeight: number;
  floorLevelLabel: string;
  rooms: FloorPlanRoom[];
  walls: FloorPlanWallSegment[];
  doorways: FloorPlanDoorway[];
  windows: FloorPlanWindow[];
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function buildExteriorAndRoomWalls(
  totalWidth: number,
  totalDepth: number,
  interiorWalls: FloorPlanWallSegment[],
  windows: FloorPlanWindow[]
): FloorPlanWallSegment[] {
  const halfW = totalWidth / 2;
  const halfD = totalDepth / 2;
  const extThick = 0.2;

  const frontWindow = windows.find((w) => Math.abs(w.z - halfD) < 0.3 && w.orientation === 'x');
  const backWindow = windows.find((w) => Math.abs(w.z + halfD) < 0.3 && w.orientation === 'x');
  const leftWindow = windows.find((w) => Math.abs(w.x + halfW) < 0.3 && w.orientation === 'z');
  const rightWindow = windows.find((w) => Math.abs(w.x - halfW) < 0.3 && w.orientation === 'z');

  const exterior: FloorPlanWallSegment[] = [
    {
      id: 'ext_north',
      x: 0,
      z: -halfD,
      length: totalWidth + extThick,
      thickness: extThick,
      orientation: 'x',
      isExterior: true,
      hasWindow: Boolean(backWindow),
      windowLength: backWindow?.length,
    },
    {
      id: 'ext_south',
      x: 0,
      z: halfD,
      length: totalWidth + extThick,
      thickness: extThick,
      orientation: 'x',
      isExterior: true,
      hasWindow: Boolean(frontWindow),
      windowLength: frontWindow?.length,
    },
    {
      id: 'ext_west',
      x: -halfW,
      z: 0,
      length: totalDepth + extThick,
      thickness: extThick,
      orientation: 'z',
      isExterior: true,
      hasWindow: Boolean(leftWindow),
      windowLength: leftWindow?.length,
    },
    {
      id: 'ext_east',
      x: halfW,
      z: 0,
      length: totalDepth + extThick,
      thickness: extThick,
      orientation: 'z',
      isExterior: true,
      hasWindow: Boolean(rightWindow),
      windowLength: rightWindow?.length,
    },
  ];

  return [...exterior, ...interiorWalls];
}

export function generatePropertyFloorPlan(property: Property): FloorPlanBlueprint {
  const amenitiesLower = (property.amenities || []).join(' ').toLowerCase();
  const hasWifi = amenitiesLower.includes('wi-fi') || amenitiesLower.includes('wifi') || amenitiesLower.includes('fiber');
  const hasBorehole = amenitiesLower.includes('water') || amenitiesLower.includes('borehole');
  const hasBalconyAmenity = amenitiesLower.includes('balcony') || amenitiesLower.includes('terrace') || amenitiesLower.includes('garden');

  const isCommercial = isCommercialProperty(property);
  const beds = Number(property.bedrooms ?? 1);
  const targetSqm = Math.max(
    24,
    Math.round((property.sqft || (isCommercial ? 520 : beds === 0 ? 340 : beds === 1 ? 650 : beds === 2 ? 960 : 1320)) * 0.0929)
  );
  const wallHeight = 2.75;
  const floorLevelLabel = property.floor && property.floor > 0 ? `Floor ${property.floor}` : 'Ground Level';

  if (isCommercial) {
    // 10m x 7m open-plan commercial layout
    const scale = Math.sqrt(Math.max(0.75, Math.min(1.45, targetSqm / 70)));
    const W = round1(9.6 * scale);
    const D = round1(6.8 * scale);
    const splitX = round1(-W * 0.14);
    const rightSplitZ = round1(D * 0.08);

    const rooms: FloorPlanRoom[] = [
      {
        id: 'main_floor',
        name: property.commercialSpecs?.deskCapacity ? 'Open Studio & Workstations' : 'Showroom & Retail Floor',
        shortLabel: 'Main Floor',
        category: 'office',
        x: (-W / 2 + splitX) / 2,
        z: 0,
        width: round1(splitX + W / 2),
        depth: D,
        areaSqm: round1((splitX + W / 2) * D),
        dimensionsLabel: `${round1(splitX + W / 2)}m × ${D}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'terrazzo',
        accentHex: '#0F766E',
        highlights: [
          property.commercialSpecs?.frontageType || 'Street-Facing Display Glass',
          hasWifi ? 'Cat6 & Fibre Trunking' : '3-Phase Ready Distribution',
        ],
        furniture: [
          { id: 'c_rec', kind: 'reception_desk', x: -W * 0.34, z: D * 0.24, rotationY: 0 },
          { id: 'c_desk1', kind: 'work_desk', x: -W * 0.24, z: -D * 0.18, rotationY: Math.PI / 2 },
          { id: 'c_desk2', kind: 'work_desk', x: -W * 0.04, z: -D * 0.18, rotationY: -Math.PI / 2 },
        ],
      },
      {
        id: 'meeting_pod',
        name: 'Executive Pod / Storage',
        shortLabel: 'Meeting Pod',
        category: 'living',
        x: (splitX + W / 2) / 2,
        z: (-D / 2 + rightSplitZ) / 2,
        width: round1(W / 2 - splitX),
        depth: round1(rightSplitZ + D / 2),
        areaSqm: round1((W / 2 - splitX) * (rightSplitZ + D / 2)),
        dimensionsLabel: `${round1(W / 2 - splitX)}m × ${round1(rightSplitZ + D / 2)}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'acoustic_carpet',
        accentHex: '#0284C7',
        highlights: ['Acoustic Partition Wall', 'Dedicated AC & Power Points'],
        furniture: [
          { id: 'c_meet', kind: 'dining_set', x: (splitX + W / 2) / 2, z: (-D / 2 + rightSplitZ) / 2, rotationY: 0 },
        ],
      },
      {
        id: 'pantry_wc',
        name: 'Staff Pantry & Washroom',
        shortLabel: 'Restroom & Tea',
        category: 'bath',
        x: (splitX + W / 2) / 2,
        z: (rightSplitZ + D / 2) / 2,
        width: round1(W / 2 - splitX),
        depth: round1(D / 2 - rightSplitZ),
        areaSqm: round1((W / 2 - splitX) * (D / 2 - rightSplitZ)),
        dimensionsLabel: `${round1(W / 2 - splitX)}m × ${round1(D / 2 - rightSplitZ)}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'porcelain_tile',
        accentHex: '#14B8A6',
        highlights: [hasBorehole ? '24/7 Borehole Supply' : 'Pressurized Line', 'Extractor Ventilation'],
        furniture: [
          { id: 'c_wc', kind: 'bath_suite', x: W * 0.34, z: D * 0.28, rotationY: -Math.PI / 2 },
        ],
      },
    ];

    const doorways: FloorPlanDoorway[] = [
      { id: 'cd_entry', x: -W * 0.34, z: D / 2, width: 1.25, orientation: 'x', isExterior: true, swingDir: -1 },
      { id: 'cd_pod', x: splitX, z: -D * 0.16, width: 0.95, orientation: 'z', swingDir: 1 },
      { id: 'cd_wc', x: splitX, z: D * 0.3, width: 0.85, orientation: 'z', swingDir: 1 },
    ];
    const windows: FloorPlanWindow[] = [
      { id: 'cw_front', x: 0, z: D / 2, length: 3.4, orientation: 'x' },
      { id: 'cw_back', x: -W * 0.16, z: -D / 2, length: 2.6, orientation: 'x' },
    ];
    const interiorWalls: FloorPlanWallSegment[] = [
      { id: 'ci_mid', x: splitX, z: -D * 0.34, length: D * 0.32, thickness: 0.14, orientation: 'z', isExterior: false },
      { id: 'ci_mid2', x: splitX, z: D * 0.06, length: D * 0.24, thickness: 0.14, orientation: 'z', isExterior: false },
      { id: 'ci_cross', x: (splitX + W / 2) / 2, z: rightSplitZ, length: W / 2 - splitX, thickness: 0.14, orientation: 'x', isExterior: false },
    ];

    return {
      propertyId: property.id,
      title: property.title,
      unitNumber: property.unitNumber || 'Unit 1',
      layoutKind: 'commercial',
      totalWidth: W,
      totalDepth: D,
      totalAreaSqm: round1(W * D),
      wallHeight,
      floorLevelLabel,
      rooms,
      walls: buildExteriorAndRoomWalls(W, D, interiorWalls, windows),
      doorways,
      windows,
    };
  }

  if (beds <= 0) {
    // Modern Studio / Bedsitter
    const scale = Math.sqrt(Math.max(0.85, Math.min(1.3, targetSqm / 34)));
    const W = round1(6.6 * scale);
    const D = round1(5.4 * scale);
    const bathW = round1(W * 0.34);
    const bathD = round1(D * 0.44);
    const splitX = round1(W / 2 - bathW);
    const bathZSplit = round1(-D / 2 + bathD);

    const rooms: FloorPlanRoom[] = [
      {
        id: 'living_sleep',
        name: 'Living & Sleeping Studio',
        shortLabel: 'Studio Suite',
        category: 'living',
        x: (-W / 2 + splitX) / 2,
        z: 0,
        width: round1(splitX + W / 2),
        depth: D,
        areaSqm: round1((splitX + W / 2) * D),
        dimensionsLabel: `${round1(splitX + W / 2)}m × ${D}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'oak_parquet',
        accentHex: '#0F766E',
        highlights: [
          'Open-plan Queen Sleep & Lounge Zone',
          hasWifi ? 'Fibre Wall Drop Ready' : 'Smart KPLC Meter',
        ],
        furniture: [
          { id: 's_bed', kind: 'bed_queen', x: -W * 0.28, z: -D * 0.16, rotationY: Math.PI / 2, scale: 0.9 },
          { id: 's_sofa', kind: 'sofa_set', x: -W * 0.24, z: D * 0.26, rotationY: 0, scale: 0.85 },
          { id: 's_ward', kind: 'wardrobe', x: splitX - 0.35, z: -D * 0.32, rotationY: -Math.PI / 2 },
        ],
      },
      {
        id: 'kitchenette',
        name: 'Compact Kitchenette',
        shortLabel: 'Kitchenette',
        category: 'kitchen',
        x: (splitX + W / 2) / 2,
        z: (bathZSplit + D / 2) / 2,
        width: bathW,
        depth: round1(D / 2 - bathZSplit),
        areaSqm: round1(bathW * (D / 2 - bathZSplit)),
        dimensionsLabel: `${bathW}m × ${round1(D / 2 - bathZSplit)}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'porcelain_tile',
        accentHex: '#D97706',
        highlights: ['Granite Prep Worktop', '2-Burner Recess & Extractor'],
        furniture: [
          { id: 's_kit', kind: 'kitchen_counter', x: W * 0.34, z: D * 0.22, rotationY: -Math.PI / 2, scale: 0.85 },
        ],
      },
      {
        id: 'bath',
        name: 'En-suite Bathroom',
        shortLabel: 'Bathroom',
        category: 'bath',
        x: (splitX + W / 2) / 2,
        z: (-D / 2 + bathZSplit) / 2,
        width: bathW,
        depth: bathD,
        areaSqm: round1(bathW * bathD),
        dimensionsLabel: `${bathW}m × ${bathD}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'porcelain_tile',
        accentHex: '#0284C7',
        highlights: [hasBorehole ? 'Borehole Hot Shower' : 'Instant Hot Shower', 'Ceramic Vanity'],
        furniture: [
          { id: 's_bath', kind: 'bath_suite', x: (splitX + W / 2) / 2, z: (-D / 2 + bathZSplit) / 2, rotationY: 0, scale: 0.88 },
        ],
      },
    ];

    const doorways: FloorPlanDoorway[] = [
      { id: 'sd_entry', x: splitX + bathW * 0.45, z: D / 2, width: 0.9, orientation: 'x', isExterior: true, swingDir: -1 },
      { id: 'sd_bath', x: splitX, z: -D * 0.16, width: 0.8, orientation: 'z', swingDir: 1 },
    ];
    const windows: FloorPlanWindow[] = [
      { id: 'sw_west', x: -W / 2, z: 0, length: 2.4, orientation: 'z' },
      { id: 'sw_north', x: -W * 0.22, z: -D / 2, length: 1.8, orientation: 'x' },
    ];
    const interiorWalls: FloorPlanWallSegment[] = [
      { id: 'si_bath_v', x: splitX, z: (-D / 2 + bathZSplit) / 2 - 0.35, length: bathD - 0.75, thickness: 0.13, orientation: 'z', isExterior: false },
      { id: 'si_bath_h', x: (splitX + W / 2) / 2, z: bathZSplit, length: bathW, thickness: 0.13, orientation: 'x', isExterior: false },
    ];

    return {
      propertyId: property.id,
      title: property.title,
      unitNumber: property.unitNumber || 'Studio',
      layoutKind: 'studio',
      totalWidth: W,
      totalDepth: D,
      totalAreaSqm: round1(W * D),
      wallHeight,
      floorLevelLabel,
      rooms,
      walls: buildExteriorAndRoomWalls(W, D, interiorWalls, windows),
      doorways,
      windows,
    };
  }

  if (beds === 1) {
    // 1 Bedroom Apartment (9.2m x 6.8m approx)
    const scale = Math.sqrt(Math.max(0.85, Math.min(1.28, targetSqm / 62)));
    const W = round1(9.2 * scale);
    const D = round1(6.8 * scale);
    const balcD = hasBalconyAmenity || true ? round1(1.35 * scale) : 0;
    const coreD = round1(D - balcD);
    const centerZOffset = -balcD / 2; // main body top, balcony at +Z front
    const splitX = round1(W * 0.06); // slightly right of center: living left, bed+bath right
    const leftSplitZ = round1(-coreD * 0.08 + centerZOffset);
    const rightSplitZ = round1(-coreD * 0.14 + centerZOffset);

    const rooms: FloorPlanRoom[] = [
      {
        id: 'living',
        name: 'Living & Dining Lounge',
        shortLabel: 'Living Lounge',
        category: 'living',
        x: (-W / 2 + splitX) / 2,
        z: (leftSplitZ + (D / 2 - balcD)) / 2,
        width: round1(splitX + W / 2),
        depth: round1(D / 2 - balcD - leftSplitZ),
        areaSqm: round1((splitX + W / 2) * (D / 2 - balcD - leftSplitZ)),
        dimensionsLabel: `${round1(splitX + W / 2)}m × ${round1(D / 2 - balcD - leftSplitZ)}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'oak_parquet',
        accentHex: '#0F766E',
        highlights: [
          'Full-Height Balcony Sliding Doors',
          hasWifi ? 'Dual-ISP Fibre Point' : 'Concealed Media Wiring',
        ],
        furniture: [
          { id: '1_sofa', kind: 'sofa_set', x: -W * 0.24, z: D / 2 - balcD - 1.55, rotationY: 0 },
          { id: '1_din', kind: 'dining_set', x: -W * 0.04, z: leftSplitZ + 0.9, rotationY: 0, scale: 0.85 },
        ],
      },
      {
        id: 'kitchen',
        name: 'Open Kitchen & Pantry',
        shortLabel: 'Kitchen',
        category: 'kitchen',
        x: (-W / 2 + splitX) / 2,
        z: (-D / 2 + leftSplitZ) / 2,
        width: round1(splitX + W / 2),
        depth: round1(leftSplitZ + D / 2),
        areaSqm: round1((splitX + W / 2) * (leftSplitZ + D / 2)),
        dimensionsLabel: `${round1(splitX + W / 2)}m × ${round1(leftSplitZ + D / 2)}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'porcelain_tile',
        accentHex: '#D97706',
        highlights: ['Quartz Counters & Upper Cabinetry', 'Dhobi / Utility Nook'],
        furniture: [
          { id: '1_kit', kind: 'kitchen_counter', x: -W * 0.24, z: -D / 2 + 0.65, rotationY: 0 },
        ],
      },
      {
        id: 'bedroom',
        name: 'Primary Bedroom Suite',
        shortLabel: 'Bedroom',
        category: 'bedroom',
        x: (splitX + W / 2) / 2,
        z: (rightSplitZ + (D / 2 - balcD)) / 2,
        width: round1(W / 2 - splitX),
        depth: round1(D / 2 - balcD - rightSplitZ),
        areaSqm: round1((W / 2 - splitX) * (D / 2 - balcD - rightSplitZ)),
        dimensionsLabel: `${round1(W / 2 - splitX)}m × ${round1(D / 2 - balcD - rightSplitZ)}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'oak_parquet',
        accentHex: '#6366F1',
        highlights: ['King/Queen Bed Clearance', 'Floor-to-Ceiling Wardrobes'],
        furniture: [
          { id: '1_bed', kind: 'bed_queen', x: (splitX + W / 2) / 2 + 0.2, z: (rightSplitZ + (D / 2 - balcD)) / 2, rotationY: -Math.PI / 2 },
          { id: '1_ward', kind: 'wardrobe', x: splitX + 0.35, z: (rightSplitZ + (D / 2 - balcD)) / 2, rotationY: Math.PI / 2 },
        ],
      },
      {
        id: 'bath',
        name: 'Bathroom & Shower',
        shortLabel: 'Bathroom',
        category: 'bath',
        x: (splitX + W / 2) / 2,
        z: (-D / 2 + rightSplitZ) / 2,
        width: round1(W / 2 - splitX),
        depth: round1(rightSplitZ + D / 2),
        areaSqm: round1((W / 2 - splitX) * (rightSplitZ + D / 2)),
        dimensionsLabel: `${round1(W / 2 - splitX)}m × ${round1(rightSplitZ + D / 2)}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'porcelain_tile',
        accentHex: '#0284C7',
        highlights: [hasBorehole ? 'Pressurized Borehole Hot Water' : 'Glass Walk-in Shower', 'Floating Vanity'],
        furniture: [
          { id: '1_bath', kind: 'bath_suite', x: (splitX + W / 2) / 2, z: (-D / 2 + rightSplitZ) / 2, rotationY: 0 },
        ],
      },
      {
        id: 'balcony',
        name: 'Sunlit Balcony Deck',
        shortLabel: 'Balcony',
        category: 'balcony',
        x: 0,
        z: D / 2 - balcD / 2,
        width: W,
        depth: balcD,
        areaSqm: round1(W * balcD),
        dimensionsLabel: `${W}m × ${balcD}m`,
        ceilingHeight: wallHeight,
        floorFinish: 'outdoor_deck',
        accentHex: '#10B981',
        highlights: [`${property.neighborhood} Outlook`, 'Tempered Glass Balustrade'],
        furniture: [
          { id: '1_balc', kind: 'balcony_lounge', x: -W * 0.24, z: D / 2 - balcD / 2, rotationY: 0 },
        ],
      },
    ];

    const balcLineZ = D / 2 - balcD;
    const doorways: FloorPlanDoorway[] = [
      { id: '1d_entry', x: splitX - 1.1, z: -D / 2, width: 0.95, orientation: 'x', isExterior: true, swingDir: 1 },
      { id: '1d_bed', x: splitX, z: balcLineZ - 1.1, width: 0.88, orientation: 'z', swingDir: 1 },
      { id: '1d_bath', x: splitX, z: -D / 2 + 1.0, width: 0.8, orientation: 'z', swingDir: 1 },
      { id: '1d_balc', x: -W * 0.22, z: balcLineZ, width: 1.6, orientation: 'x', swingDir: 1 },
    ];
    const windows: FloorPlanWindow[] = [
      { id: '1w_balc_bed', x: (splitX + W / 2) / 2, z: balcLineZ, length: 1.8, orientation: 'x' },
      { id: '1w_east', x: W / 2, z: 0.2, length: 1.8, orientation: 'z' },
      { id: '1w_west', x: -W / 2, z: 0.3, length: 2.0, orientation: 'z' },
    ];
    const interiorWalls: FloorPlanWallSegment[] = [
      { id: '1i_spine', x: splitX, z: (-D / 2 + balcLineZ) / 2, length: coreD, thickness: 0.14, orientation: 'z', isExterior: false },
      { id: '1i_right_h', x: (splitX + W / 2) / 2, z: rightSplitZ, length: W / 2 - splitX, thickness: 0.14, orientation: 'x', isExterior: false },
      { id: '1i_kitchen_stub', x: -W / 2 + 1.1, z: leftSplitZ, length: 2.2, thickness: 0.14, orientation: 'x', isExterior: false },
      { id: '1i_balc_wall', x: 0, z: balcLineZ, length: W, thickness: 0.16, orientation: 'x', isExterior: false, hasWindow: true, windowLength: 3.4 },
    ];

    return {
      propertyId: property.id,
      title: property.title,
      unitNumber: property.unitNumber || 'Unit 1B',
      layoutKind: '1br',
      totalWidth: W,
      totalDepth: D,
      totalAreaSqm: round1(W * D),
      wallHeight,
      floorLevelLabel,
      rooms,
      walls: buildExteriorAndRoomWalls(W, D, interiorWalls, windows),
      doorways,
      windows,
    };
  }

  // 2 Bedroom or 3+ Bedroom Residence
  const isThreePlus = beds >= 3;
  const scale = Math.sqrt(Math.max(0.9, Math.min(1.35, targetSqm / (isThreePlus ? 118 : 88))));
  const W = round1((isThreePlus ? 12.2 : 10.8) * scale);
  const D = round1((isThreePlus ? 9.4 : 8.0) * scale);
  const balcD = round1(1.4 * scale);
  const balcLineZ = D / 2 - balcD;
  const splitX = round1(-W * 0.04); // left = social wing, right = sleeping wing
  const kitSplitZ = round1(-D * 0.1);
  const bedSplitZ = round1(-D * 0.06);

  const rooms: FloorPlanRoom[] = [
    {
      id: 'living',
      name: 'Living & Dining Salon',
      shortLabel: 'Living Salon',
      category: 'living',
      x: (-W / 2 + splitX) / 2,
      z: (kitSplitZ + balcLineZ) / 2,
      width: round1(splitX + W / 2),
      depth: round1(balcLineZ - kitSplitZ),
      areaSqm: round1((splitX + W / 2) * (balcLineZ - kitSplitZ)),
      dimensionsLabel: `${round1(splitX + W / 2)}m × ${round1(balcLineZ - kitSplitZ)}m`,
      ceilingHeight: wallHeight,
      floorFinish: 'oak_parquet',
      accentHex: '#0F766E',
      highlights: ['Wide Entertainment Lounge', '6-Seater Dining Zone'],
      furniture: [
        { id: '2_sofa', kind: 'sofa_set', x: -W * 0.27, z: balcLineZ - 1.7, rotationY: 0 },
        { id: '2_din', kind: 'dining_set', x: -W * 0.16, z: kitSplitZ + 1.0, rotationY: 0 },
      ],
    },
    {
      id: 'kitchen',
      name: 'Chef Kitchen & Dhobi Utility',
      shortLabel: 'Kitchen',
      category: 'kitchen',
      x: (-W / 2 + splitX) / 2,
      z: (-D / 2 + kitSplitZ) / 2,
      width: round1(splitX + W / 2),
      depth: round1(kitSplitZ + D / 2),
      areaSqm: round1((splitX + W / 2) * (kitSplitZ + D / 2)),
      dimensionsLabel: `${round1(splitX + W / 2)}m × ${round1(kitSplitZ + D / 2)}m`,
      ceilingHeight: wallHeight,
      floorFinish: 'porcelain_tile',
      accentHex: '#D97706',
      highlights: ['Breakfast Peninsula', 'Washer & Drying Utility Point'],
      furniture: [
        { id: '2_kit', kind: 'kitchen_counter', x: -W * 0.26, z: -D / 2 + 0.65, rotationY: 0 },
      ],
    },
    {
      id: 'bedroom_master',
      name: 'Primary En-Suite Bedroom',
      shortLabel: 'Primary Suite',
      category: 'bedroom',
      x: (splitX + W / 2) / 2,
      z: (bedSplitZ + balcLineZ) / 2,
      width: round1(W / 2 - splitX),
      depth: round1(balcLineZ - bedSplitZ),
      areaSqm: round1((W / 2 - splitX) * (balcLineZ - bedSplitZ)),
      dimensionsLabel: `${round1(W / 2 - splitX)}m × ${round1(balcLineZ - bedSplitZ)}m`,
      ceilingHeight: wallHeight,
      floorFinish: 'oak_parquet',
      accentHex: '#6366F1',
      highlights: ['King Bed Wing', 'Walk-In Wardrobe & Balcony Access'],
      furniture: [
        { id: '2_mbed', kind: 'bed_queen', x: (splitX + W / 2) / 2 + 0.4, z: (bedSplitZ + balcLineZ) / 2, rotationY: -Math.PI / 2 },
        { id: '2_mward', kind: 'wardrobe', x: splitX + 0.45, z: (bedSplitZ + balcLineZ) / 2 - 0.5, rotationY: Math.PI / 2 },
      ],
    },
    {
      id: 'bedroom_guest',
      name: isThreePlus ? 'Bedrooms 2 & 3 Wing' : 'Bedroom 2 / Home Office',
      shortLabel: isThreePlus ? 'Guest Bedrooms' : 'Bedroom 2',
      category: 'bedroom',
      x: (splitX + W * 0.24) / 2,
      z: (-D / 2 + bedSplitZ) / 2,
      width: round1(W * 0.24 - splitX),
      depth: round1(bedSplitZ + D / 2),
      areaSqm: round1((W * 0.24 - splitX) * (bedSplitZ + D / 2)),
      dimensionsLabel: `${round1(W * 0.24 - splitX)}m × ${round1(bedSplitZ + D / 2)}m`,
      ceilingHeight: wallHeight,
      floorFinish: 'oak_parquet',
      accentHex: '#8B5CF6',
      highlights: ['Built-in Closet', 'Quiet Courtyard Exposure'],
      furniture: [
        { id: '2_gbed', kind: 'bed_single', x: (splitX + W * 0.24) / 2, z: -D / 2 + 1.25, rotationY: 0 },
        { id: '2_gdesk', kind: 'work_desk', x: splitX + 0.7, z: bedSplitZ - 0.65, rotationY: 0, scale: 0.78 },
      ],
    },
    {
      id: 'bath_main',
      name: 'Shared & En-suite Baths',
      shortLabel: 'Bathrooms',
      category: 'bath',
      x: (W * 0.24 + W / 2) / 2,
      z: (-D / 2 + bedSplitZ) / 2,
      width: round1(W / 2 - W * 0.24),
      depth: round1(bedSplitZ + D / 2),
      areaSqm: round1((W / 2 - W * 0.24) * (bedSplitZ + D / 2)),
      dimensionsLabel: `${round1(W / 2 - W * 0.24)}m × ${round1(bedSplitZ + D / 2)}m`,
      ceilingHeight: wallHeight,
      floorFinish: 'porcelain_tile',
      accentHex: '#0284C7',
      highlights: [hasBorehole ? 'Borehole 24/7 Pressure' : 'Rain Shower & Vanity', `${property.bathrooms || 2} Bath Fittings`],
      furniture: [
        { id: '2_bath', kind: 'bath_suite', x: (W * 0.24 + W / 2) / 2, z: (-D / 2 + bedSplitZ) / 2, rotationY: 0 },
      ],
    },
    {
      id: 'balcony',
      name: 'Panoramic Terrace Balcony',
      shortLabel: 'Balcony',
      category: 'balcony',
      x: 0,
      z: D / 2 - balcD / 2,
      width: W,
      depth: balcD,
      areaSqm: round1(W * balcD),
      dimensionsLabel: `${W}m × ${balcD}m`,
      ceilingHeight: wallHeight,
      floorFinish: 'outdoor_deck',
      accentHex: '#10B981',
      highlights: [`${property.neighborhood} Views`, 'Full-Span Outdoor Lounge'],
      furniture: [
        { id: '2_balc', kind: 'balcony_lounge', x: -W * 0.25, z: D / 2 - balcD / 2, rotationY: 0 },
      ],
    },
  ];

  const doorways: FloorPlanDoorway[] = [
    { id: '2d_entry', x: splitX - 1.2, z: -D / 2, width: 1.0, orientation: 'x', isExterior: true, swingDir: 1 },
    { id: '2d_m_bed', x: splitX, z: balcLineZ - 1.2, width: 0.9, orientation: 'z', swingDir: 1 },
    { id: '2d_g_bed', x: splitX, z: bedSplitZ - 0.9, width: 0.85, orientation: 'z', swingDir: 1 },
    { id: '2d_bath', x: W * 0.24, z: bedSplitZ - 0.85, width: 0.8, orientation: 'z', swingDir: 1 },
    { id: '2d_balc', x: -W * 0.24, z: balcLineZ, width: 1.8, orientation: 'x', swingDir: 1 },
  ];
  const windows: FloorPlanWindow[] = [
    { id: '2w_east', x: W / 2, z: 0.8, length: 2.1, orientation: 'z' },
    { id: '2w_west', x: -W / 2, z: 0.6, length: 2.2, orientation: 'z' },
  ];
  const interiorWalls: FloorPlanWallSegment[] = [
    { id: '2i_spine', x: splitX, z: (-D / 2 + balcLineZ) / 2, length: balcLineZ + D / 2, thickness: 0.14, orientation: 'z', isExterior: false },
    { id: '2i_right_h', x: (splitX + W / 2) / 2, z: bedSplitZ, length: W / 2 - splitX, thickness: 0.14, orientation: 'x', isExterior: false },
    { id: '2i_bath_div', x: W * 0.24, z: (-D / 2 + bedSplitZ) / 2, length: bedSplitZ + D / 2, thickness: 0.13, orientation: 'z', isExterior: false },
    { id: '2i_kit_h', x: -W / 2 + 1.3, z: kitSplitZ, length: 2.6, thickness: 0.14, orientation: 'x', isExterior: false },
    { id: '2i_balc_wall', x: 0, z: balcLineZ, length: W, thickness: 0.16, orientation: 'x', isExterior: false, hasWindow: true, windowLength: 3.8 },
  ];

  return {
    propertyId: property.id,
    title: property.title,
    unitNumber: property.unitNumber || (isThreePlus ? 'Unit 3A' : 'Unit 2A'),
    layoutKind: isThreePlus ? '3br' : '2br',
    totalWidth: W,
    totalDepth: D,
    totalAreaSqm: round1(W * D),
    wallHeight,
    floorLevelLabel,
    rooms,
    walls: buildExteriorAndRoomWalls(W, D, interiorWalls, windows),
    doorways,
    windows,
  };
}
