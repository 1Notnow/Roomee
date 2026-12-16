export type MoveInDefectSeverity = 'Minor' | 'Moderate' | 'Urgent';
export type MoveInDefectStatus = 'OPEN' | 'ACKNOWLEDGED' | 'REPAIR_DISPATCHED' | 'RESOLVED';
export type MoveInRoomConditionStatus = 'PENDING' | 'GOOD' | 'FAIR' | 'DEFECT_FOUND';
export type MoveInConditionReportStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'ACKNOWLEDGED';

export interface MoveInRoomPhoto {
  id: string;
  url: string;
  caption?: string;
  captured_at: string;
}

export interface MoveInDefectRecord {
  id: string;
  room_id: string;
  room_name: string;
  title: string;
  category: string;
  severity: MoveInDefectSeverity;
  description: string;
  photos: string[];
  status: MoveInDefectStatus;
  landlord_note?: string;
  linked_ticket_id?: string;
  reported_at: string;
  updated_at: string;
}

export interface MoveInRoomChecklistItem {
  id: string;
  label: string;
  ok: boolean;
}

export interface MoveInRoomInspection {
  id: string;
  room_name: string;
  icon_key: string;
  condition_status: MoveInRoomConditionStatus;
  checklist_items: MoveInRoomChecklistItem[];
  notes: string;
  photos: MoveInRoomPhoto[];
  defects: MoveInDefectRecord[];
  last_updated_at?: string;
}

export interface MoveInConditionReportRecord {
  id: string;
  lease_id: string;
  property_id: string;
  property_title: string;
  unit_id: string;
  tenant_id: string;
  tenant_name: string;
  tenant_phone?: string;
  landlord_id: string;
  landlord_name: string;
  inspection_date: string;
  meter_readings?: {
    electricity?: string;
    water?: string;
    keys_handed_over?: number;
  };
  general_notes: string;
  status: MoveInConditionReportStatus;
  tenant_signed_at?: string | null;
  landlord_acknowledged_at?: string | null;
  landlord_review_notes?: string | null;
  rooms: MoveInRoomInspection[];
  created_at: string;
  updated_at: string;
}

export const CONDITION_REPORT_SYNC_EVENT = 'roomee:condition-report-updated';

export const DEFECT_CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Doors/Windows',
  'Walls & Paint',
  'Locks & Security',
  'Appliances',
  'Cabinetry',
  'Other',
] as const;

export const SAMPLE_ROOM_INTAKE_PHOTOS: Record<string, Array<{ url: string; caption: string }>> = {
  room_living: [
    {
      url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=900&q=80',
      caption: 'Living room walls & floor surface check',
    },
  ],
  room_kitchen: [
    {
      url: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=80',
      caption: 'Kitchen countertop, sink & cabinets check',
    },
  ],
  room_bedroom: [
    {
      url: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80',
      caption: 'Bedroom wardrobe & window frame condition',
    },
  ],
  room_bathroom: [
    {
      url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=900&q=80',
      caption: 'Bathroom fixture & basin seal condition',
    },
  ],
  room_doors_security: [
    {
      url: 'https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=900&q=80',
      caption: 'Entry smart lock & deadbolt hardware check',
    },
  ],
  room_balcony_meters: [
    {
      url: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=900&q=80',
      caption: 'Balcony rail & meter box intake view',
    },
  ],
};

/**
 * Downscales captured/selected image files into a compressed JPEG data URL
 * so room photo sync stays fast and safe within JSON payload limits.
 */
export async function compressConditionImageFile(file: File, maxDimension = 1024): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPEG, PNG, WebP) can be attached to condition reports.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawDataUrl) {
        reject(new Error('Empty image data.'));
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
          const targetW = Math.max(1, Math.round(img.width * scale));
          const targetH = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          resolve(compressed);
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function getConditionReportStats(report?: MoveInConditionReportRecord | null) {
  if (!report || !Array.isArray(report.rooms)) {
    return {
      totalRooms: 6,
      inspectedRooms: 0,
      goodRooms: 0,
      defectRooms: 0,
      totalPhotos: 0,
      totalDefects: 0,
      openDefects: 0,
      completionPct: 0,
    };
  }

  const totalRooms = report.rooms.length;
  const inspectedRooms = report.rooms.filter((r) => r.condition_status !== 'PENDING').length;
  const goodRooms = report.rooms.filter((r) => r.condition_status === 'GOOD' || r.condition_status === 'FAIR').length;
  const defectRooms = report.rooms.filter(
    (r) => r.condition_status === 'DEFECT_FOUND' || r.defects.length > 0
  ).length;
  const totalPhotos = report.rooms.reduce((sum, r) => sum + (r.photos?.length || 0), 0);
  const totalDefects = report.rooms.reduce((sum, r) => sum + (r.defects?.length || 0), 0);
  const openDefects = report.rooms.reduce(
    (sum, r) => sum + (r.defects?.filter((d) => d.status !== 'RESOLVED').length || 0),
    0
  );
  const completionPct = totalRooms > 0 ? Math.round((inspectedRooms / totalRooms) * 100) : 0;

  return {
    totalRooms,
    inspectedRooms,
    goodRooms,
    defectRooms,
    totalPhotos,
    totalDefects,
    openDefects,
    completionPct,
  };
}
