/**
 * Business Domain Models
 * Single source of truth for all business-related types
 */

// ============================================================================
// Enums
// ============================================================================

export enum BusinessStatus {
  DRAFT = 'draft',
  PENDING = 'pending',
  VERIFIED = 'verified',
  LIVE = 'live',
  SUSPENDED = 'suspended'
}

export enum BusinessDomain {
  FOOD_BEVERAGE = 'food_beverage',
  HEALTHCARE = 'healthcare',
  SERVICES = 'services',
  RETAIL = 'retail'
}

export enum BusinessSubdomain {
  // Food & Beverage
  CAFE = 'cafe',
  RESTAURANT = 'restaurant',
  BAR = 'bar',
  CLOUD_KITCHEN = 'cloud_kitchen',
  
  // Healthcare
  CLINIC = 'clinic',
  HOSPITAL = 'hospital',
  PHARMACY = 'pharmacy',
  
  // Services
  SALON = 'salon',
  SPA = 'spa',
  GYM = 'gym',
  
  // Retail
  FASHION = 'fashion',
  ELECTRONICS = 'electronics',
  GROCERY = 'grocery'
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
// Interfaces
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

export interface DataSources {
  website_crawled: boolean;
  google_maps_synced: boolean;
  manual_entry: boolean;
  last_crawl?: string;
}

export interface Business {
  business_id: string;
  business_name: string;
  category: string;
  domain: BusinessDomain;
  subdomain: BusinessSubdomain;
  location: BusinessLocation;
  contact: BusinessContact;
  owner_name: string;
  owner_email?: string;
  status: BusinessStatus;
  whatsapp_verified: boolean;
  tool_config: ToolConfig;
  data_sources?: DataSources;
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
  domain: BusinessDomain;
  subdomain: BusinessSubdomain;
  available_tools: BusinessTool[];
  custom_tools: string[];
  disabled_tools: string[];
  total_enabled: number;
}

// ============================================================================
// Category Mapping
// ============================================================================

export interface CategoryMapping {
  category: string;
  domain: BusinessDomain;
  subdomain: BusinessSubdomain;
  displayName: string;
}

export const CATEGORY_MAPPINGS: CategoryMapping[] = [
  // Food & Beverage
  { category: 'cafe', domain: BusinessDomain.FOOD_BEVERAGE, subdomain: BusinessSubdomain.CAFE, displayName: 'Cafe / Coffee Shop' },
  { category: 'coffee_shop', domain: BusinessDomain.FOOD_BEVERAGE, subdomain: BusinessSubdomain.CAFE, displayName: 'Coffee Shop' },
  { category: 'restaurant', domain: BusinessDomain.FOOD_BEVERAGE, subdomain: BusinessSubdomain.RESTAURANT, displayName: 'Restaurant' },
  { category: 'bar', domain: BusinessDomain.FOOD_BEVERAGE, subdomain: BusinessSubdomain.BAR, displayName: 'Bar / Pub' },
  { category: 'cloud_kitchen', domain: BusinessDomain.FOOD_BEVERAGE, subdomain: BusinessSubdomain.CLOUD_KITCHEN, displayName: 'Cloud Kitchen' },
  
  // Healthcare
  { category: 'clinic', domain: BusinessDomain.HEALTHCARE, subdomain: BusinessSubdomain.CLINIC, displayName: 'Clinic' },
  { category: 'dental_clinic', domain: BusinessDomain.HEALTHCARE, subdomain: BusinessSubdomain.CLINIC, displayName: 'Dental Clinic' },
  { category: 'hospital', domain: BusinessDomain.HEALTHCARE, subdomain: BusinessSubdomain.HOSPITAL, displayName: 'Hospital' },
  { category: 'pharmacy', domain: BusinessDomain.HEALTHCARE, subdomain: BusinessSubdomain.PHARMACY, displayName: 'Pharmacy' },
  
  // Services
  { category: 'salon', domain: BusinessDomain.SERVICES, subdomain: BusinessSubdomain.SALON, displayName: 'Salon' },
  { category: 'spa', domain: BusinessDomain.SERVICES, subdomain: BusinessSubdomain.SPA, displayName: 'Spa' },
  { category: 'gym', domain: BusinessDomain.SERVICES, subdomain: BusinessSubdomain.GYM, displayName: 'Gym / Fitness Center' },
  
  // Retail
  { category: 'fashion', domain: BusinessDomain.RETAIL, subdomain: BusinessSubdomain.FASHION, displayName: 'Fashion Store' },
  { category: 'electronics', domain: BusinessDomain.RETAIL, subdomain: BusinessSubdomain.ELECTRONICS, displayName: 'Electronics Store' },
  { category: 'grocery', domain: BusinessDomain.RETAIL, subdomain: BusinessSubdomain.GROCERY, displayName: 'Grocery Store' },
];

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
    allowedTransitions: [BusinessStatus.PENDING, BusinessStatus.SUSPENDED]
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

// ============================================================================
// Helper Functions
// ============================================================================

export function getCategoryMapping(category: string): CategoryMapping | undefined {
  return CATEGORY_MAPPINGS.find(m => m.category === category.toLowerCase());
}

export function getStatusConfig(status: BusinessStatus): StatusConfig {
  return STATUS_CONFIGS[status];
}

export function canTransitionTo(currentStatus: BusinessStatus, targetStatus: BusinessStatus): boolean {
  return STATUS_CONFIGS[currentStatus].allowedTransitions.includes(targetStatus);
}

export function formatBusinessId(businessName: string, city: string): string {
  const nameSlug = businessName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 20);
  const citySlug = city.toLowerCase().slice(0, 3);
  return `${nameSlug}_${citySlug}_001`;
}
