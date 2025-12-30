/**
 * Illustrations Utilities
 * SVG illustrations as data URIs for better performance
 */

export const illustrations = {
  emptyBox: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Cg fill='none' stroke='%239CA3AF' stroke-width='2'%3E%3Crect x='50' y='80' width='100' height='80' rx='4'/%3E%3Cpath d='M50 100 L100 80 L150 100'/%3E%3Cpath d='M100 80 L100 160'/%3E%3Ccircle cx='100' cy='120' r='15' fill='%23E5E7EB'/%3E%3C/g%3E%3C/svg%3E`,
  
  rocket: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Cg fill='none' stroke='%233B82F6' stroke-width='2'%3E%3Cpath d='M100 40 Q120 60 120 90 L120 140 L80 140 L80 90 Q80 60 100 40 Z' fill='%23DBEAFE'/%3E%3Ccircle cx='100' cy='80' r='10' fill='%233B82F6'/%3E%3Cpath d='M80 140 L70 160 L80 160 Z' fill='%23F59E0B'/%3E%3Cpath d='M120 140 L130 160 L120 160 Z' fill='%23F59E0B'/%3E%3Cpath d='M90 160 L100 180 L110 160' fill='%23EF4444'/%3E%3C/g%3E%3C/svg%3E`,
  
  success: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Ccircle cx='100' cy='100' r='80' fill='%2310B981' opacity='0.1'/%3E%3Ccircle cx='100' cy='100' r='60' fill='%2310B981' opacity='0.2'/%3E%3Cpath d='M70 100 L90 120 L130 80' stroke='%2310B981' stroke-width='8' stroke-linecap='round' stroke-linejoin='round' fill='none'/%3E%3C/svg%3E`,
  
  whatsapp: `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Ccircle cx='100' cy='100' r='80' fill='%2325D366' opacity='0.1'/%3E%3Cpath d='M100 40 C65 40 37 68 37 103 C37 115 40 126 45 136 L37 163 L65 155 C74 160 85 163 97 163 C132 163 160 135 160 100 C160 65 132 37 97 37 Z' fill='%2325D366'/%3E%3Cpath d='M130 115 C128 114 118 109 116 108 C114 107 113 107 112 109 C111 111 107 115 106 116 C105 117 104 117 102 116 C100 115 94 113 87 107 C81 102 77 96 76 94 C75 92 76 91 77 90 C78 89 79 88 80 87 C81 86 81 85 82 84 C83 83 82 82 82 81 C82 80 78 70 77 68 C76 66 75 66 74 66 C73 66 72 66 71 66 C70 66 68 66 67 68 C65 70 61 74 61 84 C61 94 68 104 69 105 C70 106 77 116 88 120 C99 124 99 121 103 121 C107 121 115 117 117 113 C119 109 119 106 118 105 C117 104 116 104 114 103 Z' fill='white'/%3E%3C/svg%3E`,
};

export function getIllustration(type: keyof typeof illustrations): string {
  return illustrations[type] || illustrations.emptyBox;
}
