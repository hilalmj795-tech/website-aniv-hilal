export type PlaceStatus = 'locked' | 'active' | 'done';

export interface AppSettings {
  unlockAtIso: string;
  eventDateLabel: string;
  eventDateIso: string;
  testMode: boolean;
  requirePin: boolean;
  accessPin: string;
  adminPassword: string;
  anniversaryTitle: string;
  anniversaryDateRange: string;
  anniversaryMessage: string;
  anniversarySignature: string;
  musicEnabled: boolean;
  musicUrl: string;
}

export interface Place {
  id: string;
  order: number;
  time: string;
  name: string;
  region: 'Kota Bogor' | 'Kabupaten Bogor' | string;
  address: string;
  lat: number;
  lng: number;
  gmapsUrl: string;
  message: string;
}

export interface PlaceProgress {
  placeId: string;
  status: PlaceStatus;
  completedAt: string | null;
}

export interface MemoryPhoto {
  id: string;
  placeId: string;
  filename: string;
  thumbFilename: string;
  caption: string;
  uploadedAt: string;
  sizeBytes: number;
  mimeType: string;
}

export interface DatabaseSchema {
  settings: AppSettings;
  places: Place[];
  progress: PlaceProgress[];
  photos: MemoryPhoto[];
}

export interface EnrichedPlace extends Place {
  status: PlaceStatus;
  completedAt: string | null;
  photos: Array<MemoryPhoto & { url: string; thumbUrl: string }>;
}

export interface PublicStatusResponse {
  serverNowMs: number;
  targetMs: number;
  unlockAtIso: string;
  testMode: boolean;
  isUnlocked: boolean;
  requirePin: boolean;
  isAuthenticated: boolean;
  eventDateLabel: string;
}

export interface JourneyResponse {
  settings: Omit<AppSettings, 'accessPin' | 'adminPassword'>;
  places: EnrichedPlace[];
  doneCount: number;
  totalCount: number;
  allDone: boolean;
  heroPhotoVersion?: number;
}
