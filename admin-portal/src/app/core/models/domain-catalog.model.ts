/**
 * Domain Catalog Models
 *
 * Backend-owned vertical metadata used by the agnostic Shell for business
 * registration and display labels/icons.
 */

export interface SubdomainDescriptor {
  id: string;
  name: string;
  icon?: string;
}

export interface DomainDescriptor {
  id: string;
  name: string;
  icon: string;
  subdomains: SubdomainDescriptor[];
}

export interface DomainCatalog {
  domains: DomainDescriptor[];
}
