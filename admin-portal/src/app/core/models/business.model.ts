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
  ACTIVE = 'active',        // PRIMARY STATE - business can use tools immediately
  SUSPENDED = 'suspended',
  // DEPRECATED - kept for backward compatibility
  ENRICHING = 'enriching',
  PENDING_REVIEW = 'pending_review',
  PENDING = 'pending',
  VERIFIED = 'verified',
  LIVE = 'live'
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
 * 
 * PRIMARY VERTICALS (Jan 2026): Legal and CA
 * These are professionals who benefit most from RAG + customized tools
 */
export const BUSINESS_DOMAINS: Domain[] = [
  // PRIMARY VERTICALS
  {
    id: 'legal',
    name: 'Legal Services',
    icon: '⚖️',
    subdomains: [
      { id: 'general', name: 'General Practice' },
      { id: 'litigation', name: 'Litigation & Disputes' },
      { id: 'corporate', name: 'Corporate & Commercial' },
      { id: 'tax_advisory', name: 'Tax & Regulatory' },
    ]
  },
  {
    id: 'ca',
    name: 'Chartered Accountancy',
    icon: '📊',
    subdomains: [
      { id: 'general', name: 'General Practice' },
      { id: 'audit', name: 'Audit & Assurance' },
      { id: 'tax', name: 'Tax & GST' },
      { id: 'advisory', name: 'Accounting & Advisory' },
    ]
  },
  // FUTURE VERTICALS
  {
    id: 'consulting',
    name: 'Consulting',
    icon: '💼',
    subdomains: [
      { id: 'general', name: 'General Consulting' },
      { id: 'management', name: 'Management & Strategy' },
      { id: 'technology', name: 'Technology & HR' },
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

/**
 * Map old subdomain IDs to new consolidated IDs.
 * Existing MongoDB documents may have these old values.
 */
const SUBDOMAIN_MIGRATION: Record<string, Record<string, string>> = {
  legal: {
    criminal: 'litigation', civil: 'litigation', family: 'litigation',
    property: 'corporate', ip: 'corporate',
    tax: 'tax_advisory',
  },
  ca: {
    compliance: 'audit',
    gst: 'tax',
    accounting: 'advisory',
  },
  consulting: {
    business: 'management',
    it: 'technology', hr: 'technology',
  },
};

export function getSubdomainName(domainId: string, subdomainId: string): string {
  const domain = getDomainById(domainId);
  if (!domain) return subdomainId;
  // Try direct match first, then migrate old ID
  const direct = domain.subdomains.find(s => s.id === subdomainId);
  if (direct) return direct.name;
  const migrated = SUBDOMAIN_MIGRATION[domainId]?.[subdomainId];
  if (migrated) {
    const mapped = domain.subdomains.find(s => s.id === migrated);
    if (mapped) return mapped.name;
  }
  return subdomainId;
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
    description: 'Initial state during registration',
    allowedTransitions: [BusinessStatus.ACTIVE, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.ACTIVE]: {
    status: BusinessStatus.ACTIVE,
    label: 'Active',
    color: 'green',
    description: 'Business is active and can use all tools',
    allowedTransitions: [BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.SUSPENDED]: {
    status: BusinessStatus.SUSPENDED,
    label: 'Suspended',
    color: 'red',
    description: 'Temporarily disabled by admin',
    allowedTransitions: [BusinessStatus.ACTIVE, BusinessStatus.DRAFT]
  },
  // DEPRECATED - kept for backward compatibility
  [BusinessStatus.ENRICHING]: {
    status: BusinessStatus.ENRICHING,
    label: 'Setting Up',
    color: 'blue',
    description: '(Deprecated) AI is crawling and processing your business data',
    allowedTransitions: [BusinessStatus.ACTIVE, BusinessStatus.PENDING_REVIEW, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.PENDING_REVIEW]: {
    status: BusinessStatus.PENDING_REVIEW,
    label: 'Ready for Review',
    color: 'yellow',
    description: '(Deprecated) AI data ready, please review and confirm',
    allowedTransitions: [BusinessStatus.ACTIVE, BusinessStatus.VERIFIED, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.PENDING]: {
    status: BusinessStatus.PENDING,
    label: 'Pending',
    color: 'yellow',
    description: '(Deprecated) OTP verified, awaiting profile review',
    allowedTransitions: [BusinessStatus.ACTIVE, BusinessStatus.VERIFIED, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.VERIFIED]: {
    status: BusinessStatus.VERIFIED,
    label: 'Verified',
    color: 'blue',
    description: '(Deprecated) Profile reviewed, ready to go live',
    allowedTransitions: [BusinessStatus.ACTIVE, BusinessStatus.LIVE, BusinessStatus.SUSPENDED]
  },
  [BusinessStatus.LIVE]: {
    status: BusinessStatus.LIVE,
    label: 'Live',
    color: 'green',
    description: '(Deprecated) Alias for Active',
    allowedTransitions: [BusinessStatus.ACTIVE, BusinessStatus.SUSPENDED]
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

export interface Project {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  tags?: string[];
  isDefault?: boolean;
  documents: Array<{id: string; name: string; size: string; uploadedAt: string}>;
  updatedAt?: string;
}
