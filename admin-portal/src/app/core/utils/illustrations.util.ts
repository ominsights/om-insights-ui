/**
 * Illustrations Utilities
 * SVG illustrations as data URIs for better performance
 */

export const illustrations = {
  emptyBox: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Cg fill='none' stroke='%239CA3AF' stroke-width='2'%3E%3Crect x='50' y='80' width='100' height='80' rx='4'/%3E%3Cpath d='M50 100 L100 80 L150 100'/%3E%3Cpath d='M100 80 L100 160'/%3E%3Ccircle cx='100' cy='120' r='15' fill='%23E5E7EB'/%3E%3C/g%3E%3C/svg%3E`,
  
  rocket: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Cg fill='none' stroke='%233B82F6' stroke-width='2'%3E%3Cpath d='M100 40 Q120 60 120 90 L120 140 L80 140 L80 90 Q80 60 100 40 Z' fill='%23DBEAFE'/%3E%3Ccircle cx='100' cy='80' r='10' fill='%233B82F6'/%3E%3Cpath d='M80 140 L70 160 L80 160 Z' fill='%23F59E0B'/%3E%3Cpath d='M120 140 L130 160 L120 160 Z' fill='%23F59E0B'/%3E%3Cpath d='M90 160 L100 180 L110 160' fill='%23EF4444'/%3E%3C/g%3E%3C/svg%3E`,
  
  success: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Ccircle cx='100' cy='100' r='80' fill='%2310B981' opacity='0.1'/%3E%3Ccircle cx='100' cy='100' r='60' fill='%2310B981' opacity='0.2'/%3E%3Cpath d='M70 100 L90 120 L130 80' stroke='%2310B981' stroke-width='8' stroke-linecap='round' stroke-linejoin='round' fill='none'/%3E%3C/svg%3E`,
};

export function getIllustration(type: keyof typeof illustrations): string {
  return illustrations[type] || illustrations.emptyBox;
}
