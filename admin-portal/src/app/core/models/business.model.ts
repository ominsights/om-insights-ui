/**
 * Business Domain Models
 * Domain → Subdomain hierarchy for tool selection
 * Includes Business Enrichment types for AI-powered profile generation
 */

// ============================================================================
// Enums
// ============================================================================

export enum BusinessStatus {
  DRAFT = 'draft',
  ENRICHING = 'enriching',
  PENDING_REVIEW = 'pending_review',
  PENDING = 'pending',
  VERIFIED = 'verified',
  LIVE = 'live',
  SUSPENDED = 'suspended'
}

export enum EnrichmentStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed'
}

export enum TaskStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
  SKIPPED = 'skipped'
}

export enum BusinessPlan {
  FREE = 'free',
  STARTER = 'starter',
  GROWTH = 'growth',
  PRO = 'pro'
}

export enum ToolLayer {
  UNIVERSAL = 'universal',
  DOMAIN = 'domain',
  SUBDOMAIN = 'subdomain',
  CUSTOM = 'custom'
}

// ============================================================================
// Domain → Subdomain Hierarchy
// ============================================================================

export interface Subdomain {
  id: string;
  name: string;
  icon?: string;
}

export interface Domain {
  id: string;
  name: string;
  icon: string;
  subdomains: Subdomain[];
}

/**
 * Master list of domains and subdomains
 * This drives the UI dropdowns and tool selection
 */
export const BUSINESS_DOMAINS: Domain[] = [
  {
    id: 'food_beverage',
    name: 'Food & Beverage',
    icon: '🍽️',
    subdomains: [
      { id: 'cafe', name: 'Cafe / Coffee Shop' },
      { id: 'restaurant', name: 'Restaurant' },
      { id: 'bar', name: 'Bar / Pub' },
      { id: 'cloud_kitchen', name: 'Cloud Kitchen' },
      { id: 'bakery', name: 'Bakery' },
      { id: 'food_truck', name: 'Food Truck' },
    ]
  },
  {
    id: 'healthcare',
    name: 'Healthcare',
    icon: '🏥',
    subdomains: [
      { id: 'clinic', name: 'Clinic' },
      { id: 'hospital', name: 'Hospital' },
      { id: 'pharmacy', name: 'Pharmacy' },
      { id: 'dental', name: 'Dental Clinic' },
      { id: 'diagnostic', name: 'Diagnostic Lab' },
      { id: 'ayurveda', name: 'Ayurveda / Wellness Center' },
    ]
  },
  {
    id: 'beauty_wellness',
    name: 'Beauty & Wellness',
    icon: '💇',
    subdomains: [
      { id: 'salon', name: 'Salon' },
      { id: 'spa', name: 'Spa' },
      { id: 'gym', name: 'Gym / Fitness Center' },
      { id: 'yoga', name: 'Yoga Studio' },
      { id: 'beauty_parlour', name: 'Beauty Parlour' },
    ]
  },
  {
    id: 'retail',
    name: 'Retail',
    icon: '🛒',
    subdomains: [
      { id: 'grocery', name: 'Grocery Store' },
      { id: 'electronics', name: 'Electronics' },
      { id: 'clothing', name: 'Clothing / Fashion' },
      { id: 'jewelry', name: 'Jewelry Store' },
      { id: 'furniture', name: 'Furniture Store' },
      { id: 'general_store', name: 'General Store' },
    ]
  },
  {
    id: 'services',
    name: 'Professional Services',
    icon: '🔧',
    subdomains: [
      { id: 'repair', name: 'Repair / Maintenance' },
      { id: 'cleaning', name: 'Cleaning Services' },
      { id: 'photography', name: 'Photography Studio' },
      { id: 'event_planning', name: 'Event Planning' },
      { id: 'consulting', name: 'Consulting' },
      { id: 'legal', name: 'Legal Services' },
    ]
  },
  {
    id: 'education',
    name: 'Education',
    icon: '📚',
    subdomains: [
      { id: 'coaching', name: 'Coaching Center' },
      { id: 'school', name: 'School' },
      { id: 'training', name: 'Training Institute' },
      { id: 'music_dance', name: 'Music / Dance Academy' },
    ]
  },
  {
    id: 'hospitality',
    name: 'Hospitality',
    icon: '🏨',
    subdomains: [
      { id: 'hotel', name: 'Hotel' },
      { id: 'motel', name: 'Motel' },
      { id: 'resort', name: 'Resort' },
      { id: 'homestay', name: 'Homestay / B&B' },
      { id: 'hostel', name: 'Hostel' },
      { id: 'guest_house', name: 'Guest House' },
    ]
  },
];

// Helper functions
export function getDomainById(domainId: string): Domain | undefined {
  return BUSINESS_DOMAINS.find(d => d.id === domainId);
}

export function getSubdomainsByDomain(domainId: string): Subdomain[] {
  return getDomainById(domainId)?.subdomains || [];
}

export function getDomainName(domainId: string): string {
  return getDomainById(domainId)?.name || domainId;
}

export function getSubdomainName(domainId: string, subdomainId: string): string {
  const domain = getDomainById(domainId);
  return domain?.subdomains.find(s => s.id === subdomainId)?.name || subdomainId;
}


// ============================================================================
// Business Interfaces
// ============================================================================

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface BusinessLocation {
  city: string;
  area: string;
  address?: string;
  landmark?: string;
  pincode?: string;
  state?: string;
  coordinates?: Coordinates;
  google_maps_url?: string;
}

export interface BusinessContact {
  phone: string;
  whatsapp: string;
  email?: string;
  website?: string;
}

export interface ToolConfig {
  custom_tools: string[];
  disabled_tools: string[];
}

export interface Business {
  business_id: string;
  business_name: string;
  domain: string;      // e.g., 'food_beverage'
  subdomain: string;   // e.g., 'cafe'
  category?: string;   // Legacy field, maps to subdomain
  location: BusinessLocation;
  contact: BusinessContact;
  owner_name: string;
  owner_email?: string;
  status: BusinessStatus;
  whatsapp_verified: boolean;
  tool_config: ToolConfig;
  data_sources?: DataSources;
  enrichment?: EnrichmentData;
  verified_data?: VerifiedData;
  plan: BusinessPlan;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  activated_at?: string;
  deleted_at?: string;
}

export interface BusinessTool {
  name: string;
  description: string;
  layer: ToolLayer;
  enabled: boolean;
}

export interface BusinessToolConfig {
  business_id: string;
  domain: string;
  subdomain: string;
  available_tools: BusinessTool[];
  custom_tools: string[];
  disabled_tools: string[];
  total_enabled: number;
}

// ============================================================================
// Status Configuration
// ============================================================================

export interface StatusConfig {
  status: BusinessStatus;
  label: string;
  color: 'gray' | 'yellow' | 'blue' | 'green' | 'red';
  description: string;
  allowedTransitions: BusinessStatus[];
}

export const STATUS_CONFIGS: Record<BusinessStatus, StatusConfig> = {
  [BusinessStatus.DRAFT]: {
    status: BusinessStatus.DRAFT,
    label: 'Draft',
    color: 'gray',
    description: 'Initial state, awaiting OTP verification',
    allowedTransitions: [BusinessStatus.ENRICHING, BusinessStatus.PENDING, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.ENRICHING]: {
    status: BusinessStatus.ENRICHING,
    label: 'Setting Up',
    color: 'blue',
    description: 'AI is crawling and processing your business data',
    allowedTransitions: [BusinessStatus.PENDING_REVIEW, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.PENDING_REVIEW]: {
    status: BusinessStatus.PENDING_REVIEW,
    label: 'Ready for Review',
    color: 'yellow',
    description: 'AI data ready, please review and confirm',
    allowedTransitions: [BusinessStatus.VERIFIED, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.PENDING]: {
    status: BusinessStatus.PENDING,
    label: 'Pending',
    color: 'yellow',
    description: 'OTP verified, awaiting profile review',
    allowedTransitions: [BusinessStatus.VERIFIED, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.VERIFIED]: {
    status: BusinessStatus.VERIFIED,
    label: 'Verified',
    color: 'blue',
    description: 'Profile reviewed, ready to go live',
    allowedTransitions: [BusinessStatus.LIVE, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.LIVE]: {
    status: BusinessStatus.LIVE,
    label: 'Live',
    color: 'green',
    description: 'Active, AI assistant is serving customers',
    allowedTransitions: [BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.SUSPENDED]: {
    status: BusinessStatus.SUSPENDED,
    label: 'Suspended',
    color: 'red',
    description: 'Temporarily disabled',
    allowedTransitions: [BusinessStatus.DRAFT, BusinessStatus.PENDING, BusinessStatus.VERIFIED, BusinessStatus.LIVE]
  }
};

export function getStatusConfig(status: BusinessStatus): StatusConfig {
  return STATUS_CONFIGS[status];
}

export function canTransitionTo(currentStatus: BusinessStatus, targetStatus: BusinessStatus): boolean {
  return STATUS_CONFIGS[currentStatus].allowedTransitions.includes(targetStatus);
}

// ============================================================================
// Enrichment Types (AI Business Profile Generation)
// ============================================================================

export interface ServiceItem {
  name: string;
  description?: string;
  price?: number;
  category?: string;
}

export interface MenuItem {
  name: string;
  description?: string;
  price?: number;
  category?: string;
  is_vegetarian?: boolean;
  is_available?: boolean;
}

export interface FAQ {
  question: string;
  answer: string;
  category?: string;
}

export interface Photo {
  url: string;
  caption?: string;
  source: 'website' | 'google' | 'uploaded';
}

export interface OperatingHours {
  open: string;
  close: string;
  is_24h?: boolean;
  is_closed?: boolean;
}

export interface ReviewsSummary {
  average_rating?: number;
  total_reviews: number;
  highlights: string[];
}

export interface AIGeneratedData {
  description?: string;
  hours?: Record<string, OperatingHours>;
  services: ServiceItem[];
  menu_items: MenuItem[];
  faqs: FAQ[];
  photos: Photo[];
  reviews_summary?: ReviewsSummary;
  confidence_scores: Record<string, number>;
}

export interface EnrichmentProgress {
  website_crawl: TaskStatus;
  google_parse: TaskStatus;
  document_parse: TaskStatus;
  ai_generation: TaskStatus;
}

export interface CrawlSource {
  url: string;
  status: TaskStatus;
  crawled_at?: string;
  pages_crawled?: number;
  error?: string;
}

export interface DocumentSource {
  document_id: string;
  filename: string;
  url: string;
  uploaded_at: string;
  parsed_at?: string;
  status?: TaskStatus;
}

export interface EnrichmentSources {
  website?: CrawlSource;
  google?: CrawlSource;
  documents: DocumentSource[];
}

export interface EnrichmentData {
  status: EnrichmentStatus;
  started_at?: string;
  completed_at?: string;
  progress: EnrichmentProgress;
  ai_data?: AIGeneratedData;
  sources?: EnrichmentSources;
  error?: string;
  estimated_remaining_seconds?: number;
}

export interface DataSources {
  website_url?: string;
  google_business_url?: string;
  documents: DocumentSource[];
  website_crawled?: boolean;
  google_maps_synced?: boolean;
  manual_entry?: boolean;
  last_crawl?: string;
}

export interface VerifiedData {
  description?: string;
  hours?: Record<string, OperatingHours>;
  services: ServiceItem[];
  menu_items: MenuItem[];
  faqs: FAQ[];
  photos: Photo[];
  verified_at?: string;
}

