import type { AmenityCategory, AmenityItem } from '../types/landlord.ts';

export interface AmenityCategoryMeta {
  key: AmenityCategory;
  title: string;
  subtitle: string;
  badgeColor: string;
  icon: string;
}

export const AMENITY_CATEGORIES: AmenityCategoryMeta[] = [
  {
    key: 'UTILITIES',
    title: 'UTILITIES',
    subtitle: 'Water, electricity & connectivity essentials',
    badgeColor: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: '⚡',
  },
  {
    key: 'SECURITY',
    title: 'SECURITY',
    subtitle: 'Perimeter protection, surveillance & access control',
    badgeColor: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: '🛡️',
  },
  {
    key: 'BUILDING',
    title: 'BUILDING',
    subtitle: 'Structural features, elevators, balconies & parking',
    badgeColor: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    icon: '🏢',
  },
  {
    key: 'LIFESTYLE',
    title: 'LIFESTYLE',
    subtitle: 'Fitness, recreation, swimming & community spaces',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: '🌿',
  },
  {
    key: 'INTERIOR',
    title: 'INTERIOR',
    subtitle: 'In-unit fixtures, finishes, cabinetry & hot showers',
    badgeColor: 'bg-rose-50 text-rose-800 border-rose-200',
    icon: '🛋️',
  },
];

/**
 * Master Relational Catalogue of Standardized Amenities
 * Eliminates uncontrolled text duplication and misspellings
 */
export const STANDARD_AMENITIES: AmenityItem[] = [
  // 1. UTILITIES
  {
    id: 'util_water',
    name: 'Water',
    category: 'UTILITIES',
    iconName: 'Droplets',
    emoji: '💧',
    description: 'Constant county/piped municipal water connection',
  },
  {
    id: 'util_electricity',
    name: 'Electricity',
    category: 'UTILITIES',
    iconName: 'Zap',
    emoji: '⚡',
    description: 'Dedicated KPLC meter or reliable token system',
  },
  {
    id: 'util_backup_generator',
    name: 'Backup Generator',
    category: 'UTILITIES',
    iconName: 'BatteryCharging',
    emoji: '🔋',
    description: 'Automatic standby power for common areas or units',
  },
  {
    id: 'util_borehole',
    name: 'Borehole',
    category: 'UTILITIES',
    iconName: 'Droplets',
    emoji: '🚰',
    description: 'On-site borehole ensuring 24/7 uninterruptible water backup',
  },
  {
    id: 'util_internet_wifi',
    name: 'Internet/Wi-Fi',
    category: 'UTILITIES',
    iconName: 'Wifi',
    emoji: '📶',
    description: 'High-speed fiber installed or readily provisioned',
  },

  // 2. SECURITY
  {
    id: 'sec_security_guard',
    name: 'Security Guard',
    category: 'SECURITY',
    iconName: 'Shield',
    emoji: '👮',
    description: '24/7 uniformed guards stationed at main barrier',
  },
  {
    id: 'sec_cctv',
    name: 'CCTV',
    category: 'SECURITY',
    iconName: 'Video',
    emoji: '📹',
    description: '24/7 camera surveillance across corridors & gates',
  },
  {
    id: 'sec_electric_fence',
    name: 'Electric Fence',
    category: 'SECURITY',
    iconName: 'Zap',
    emoji: '⚡',
    description: 'Live energized top perimeter security wire with alarm',
  },
  {
    id: 'sec_gated_compound',
    name: 'Gated Compound',
    category: 'SECURITY',
    iconName: 'Fence',
    emoji: '🧱',
    description: 'Private enclosed residential compound with barrier entry',
  },
  {
    id: 'sec_controlled_access',
    name: 'Controlled Access',
    category: 'SECURITY',
    iconName: 'Lock',
    emoji: '🔐',
    description: 'Biometric, keycard, or intercom entrance gate verification',
  },

  // 3. BUILDING
  {
    id: 'bld_lift',
    name: 'Lift',
    category: 'BUILDING',
    iconName: 'ArrowUpCircle',
    emoji: '🛗',
    description: 'Modern high-speed passenger elevators servicing all floors',
  },
  {
    id: 'bld_balcony',
    name: 'Balcony',
    category: 'BUILDING',
    iconName: 'Sun',
    emoji: '🌅',
    description: 'Private outdoor balcony with natural light and views',
  },
  {
    id: 'bld_rooftop',
    name: 'Rooftop',
    category: 'BUILDING',
    iconName: 'Building',
    emoji: '🏙️',
    description: 'Accessible rooftop terrace or communal viewing lounge',
  },
  {
    id: 'bld_laundry_area',
    name: 'Laundry Area',
    category: 'BUILDING',
    iconName: 'Shirt',
    emoji: '🧺',
    description: 'Dedicated clothes drying lines or washing machine bay',
  },
  {
    id: 'bld_parking',
    name: 'Parking',
    category: 'BUILDING',
    iconName: 'Car',
    emoji: '🚗',
    description: 'Designated resident parking bay (cabro/underground)',
  },
  {
    id: 'bld_visitor_parking',
    name: 'Visitor Parking',
    category: 'BUILDING',
    iconName: 'Users',
    emoji: '🅿️',
    description: 'Separate designated guest bays within the compound',
  },

  // 4. LIFESTYLE
  {
    id: 'life_gym',
    name: 'Gym',
    category: 'LIFESTYLE',
    iconName: 'Dumbbell',
    emoji: '🏋️',
    description: 'Equipped resident fitness centre & cardio room',
  },
  {
    id: 'life_swimming_pool',
    name: 'Swimming Pool',
    category: 'LIFESTYLE',
    iconName: 'Waves',
    emoji: '🏊',
    description: 'Maintained swimming pool for residents and family',
  },
  {
    id: 'life_garden',
    name: 'Garden',
    category: 'LIFESTYLE',
    iconName: 'TreePine',
    emoji: '🌳',
    description: 'Landscaped green lawns & relaxing outdoor seating',
  },
  {
    id: 'life_childrens_play_area',
    name: "Children's Play Area",
    category: 'LIFESTYLE',
    iconName: 'Baby',
    emoji: '🛝',
    description: 'Secure, padded playground with swings and slides',
  },
  {
    id: 'life_pet_friendly',
    name: 'Pet Friendly',
    category: 'LIFESTYLE',
    iconName: 'Dog',
    emoji: '🐾',
    description: 'Accommodating dogs, cats, and domestic pets',
  },

  // 5. INTERIOR
  {
    id: 'int_wardrobes',
    name: 'Wardrobes',
    category: 'INTERIOR',
    iconName: 'DoorClosed',
    emoji: '🚪',
    description: 'Built-in floor-to-ceiling bedroom wardrobes and hangers',
  },
  {
    id: 'int_kitchen_cabinets',
    name: 'Kitchen Cabinets',
    category: 'INTERIOR',
    iconName: 'Box',
    emoji: '🍳',
    description: 'Fitted upper and lower pantry storage cabinets',
  },
  {
    id: 'int_hot_shower',
    name: 'Hot Shower',
    category: 'INTERIOR',
    iconName: 'ShowerHead',
    emoji: '🚿',
    description: 'Instant electric shower head or solar water heating',
  },
  {
    id: 'int_tiled_floor',
    name: 'Tiled Floor',
    category: 'INTERIOR',
    iconName: 'Grid',
    emoji: '✨',
    description: 'Ceramic/porcelain polished tiles across all rooms',
  },
  {
    id: 'int_ensuite_bedroom',
    name: 'Ensuite Bedroom',
    category: 'INTERIOR',
    iconName: 'Bath',
    emoji: '🛁',
    description: 'Private bathroom attached directly inside the master room',
  },
];

/**
 * Standard relational IDs map for rapid lookup
 */
export const AMENITIES_BY_ID: Record<string, AmenityItem> = STANDARD_AMENITIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, AmenityItem>
);

/**
 * Helper to resolve an amenity relationally by ID, checking standard and custom catalogue
 */
export function getAmenityById(id: string, customList: AmenityItem[] = []): AmenityItem | undefined {
  if (AMENITIES_BY_ID[id]) {
    return AMENITIES_BY_ID[id];
  }
  return customList.find((c) => c.id === id);
}

/**
 * Get all amenities belonging to a category
 */
export function getAmenitiesByCategory(
  category: AmenityCategory,
  customList: AmenityItem[] = []
): AmenityItem[] {
  const standard = STANDARD_AMENITIES.filter((a) => a.category === category);
  const custom = customList.filter((a) => a.category === category);
  return [...standard, ...custom];
}

/**
 * Converts relational amenity IDs into human display names
 */
export function resolveAmenityNames(ids: string[], customList: AmenityItem[] = []): string[] {
  return ids
    .map((id) => {
      const match = getAmenityById(id, customList);
      return match ? match.name : id;
    })
    .filter(Boolean);
}

/**
 * Converts legacy amenity name strings into relational IDs where possible
 */
export function mapLegacyNamesToRelationalIds(names: string[]): string[] {
  const result: string[] = [];
  const normalizedMap: Record<string, string> = {
    'water': 'util_water',
    'constant water': 'util_water',
    'borehole': 'util_borehole',
    'borehole water backup': 'util_borehole',
    'borehole water': 'util_borehole',
    'electricity': 'util_electricity',
    'prepaid electricity': 'util_electricity',
    'token power meter': 'util_electricity',
    'backup generator': 'util_backup_generator',
    'generator': 'util_backup_generator',
    'internet': 'util_internet_wifi',
    'wi-fi': 'util_internet_wifi',
    'wifi': 'util_internet_wifi',
    'internet/wi-fi': 'util_internet_wifi',
    'high-speed fiber internet': 'util_internet_wifi',
    'security guard': 'sec_security_guard',
    '24/7 security guard': 'sec_security_guard',
    'security': 'sec_security_guard',
    'cctv': 'sec_cctv',
    'cctv surveillance': 'sec_cctv',
    'electric fence': 'sec_electric_fence',
    'gated compound': 'sec_gated_compound',
    'secure gate': 'sec_gated_compound',
    'controlled access': 'sec_controlled_access',
    'biometric smart lock': 'sec_controlled_access',
    'biometric gate access': 'sec_controlled_access',
    'lift': 'bld_lift',
    'elevator': 'bld_lift',
    'high-speed lift': 'bld_lift',
    'balcony': 'bld_balcony',
    'balcony with views': 'bld_balcony',
    'rooftop': 'bld_rooftop',
    'rooftop terrace': 'bld_rooftop',
    'laundry area': 'bld_laundry_area',
    'laundry drying area': 'bld_laundry_area',
    'parking': 'bld_parking',
    'dedicated parking': 'bld_parking',
    'visitor parking': 'bld_visitor_parking',
    'gym': 'life_gym',
    'swimming pool': 'life_swimming_pool',
    'pool': 'life_swimming_pool',
    'garden': 'life_garden',
    "children's play area": 'life_childrens_play_area',
    'play area': 'life_childrens_play_area',
    'pet friendly': 'life_pet_friendly',
    'wardrobes': 'int_wardrobes',
    'kitchen cabinets': 'int_kitchen_cabinets',
    'hot shower': 'int_hot_shower',
    'instant hot shower': 'int_hot_shower',
    'tiled floor': 'int_tiled_floor',
    'ensuite bedroom': 'int_ensuite_bedroom',
    'ensuite': 'int_ensuite_bedroom',
  };

  names.forEach((name) => {
    const clean = name.trim().toLowerCase();
    if (normalizedMap[clean]) {
      if (!result.includes(normalizedMap[clean])) {
        result.push(normalizedMap[clean]);
      }
    } else {
      // Check if it matches any standard ID directly
      if (AMENITIES_BY_ID[name]) {
        if (!result.includes(name)) result.push(name);
      } else {
        // Keep as-is if already relational or custom
        if (!result.includes(name)) result.push(name);
      }
    }
  });

  return result;
}

/**
 * Creates a new relational custom amenity record
 */
export function createCustomAmenityRecord(name: string, category: AmenityCategory = 'CUSTOM'): AmenityItem {
  const trimmed = name.trim();
  const slug = trimmed.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const id = `custom_${Date.now()}_${slug}`;

  let emoji = '✨';
  if (category === 'UTILITIES') emoji = '💡';
  if (category === 'SECURITY') emoji = '🔒';
  if (category === 'BUILDING') emoji = '🏛️';
  if (category === 'LIFESTYLE') emoji = '🎯';
  if (category === 'INTERIOR') emoji = '🪑';

  return {
    id,
    name: trimmed,
    category,
    emoji,
    isCustom: true,
    addedAt: new Date().toISOString(),
    description: `Landlord custom amenity: ${trimmed}`,
  };
}

/**
 * Default relational amenities for initial property drafts
 */
export const DEFAULT_RELATIONAL_AMENITY_IDS = [
  'util_water',
  'util_electricity',
  'util_borehole',
  'util_internet_wifi',
  'sec_security_guard',
  'sec_cctv',
  'sec_electric_fence',
  'sec_gated_compound',
  'bld_parking',
  'bld_balcony',
  'int_wardrobes',
  'int_kitchen_cabinets',
  'int_hot_shower',
  'int_tiled_floor',
];
