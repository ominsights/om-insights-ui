/**
 * Illustrations Utilities
 * Centralized asset paths for SVG illustrations.
 */

export const illustrations = {
  emptyBox: 'assets/illustrations/empty-box.svg',
  rocket: 'assets/illustrations/rocket.svg',
  success: 'assets/illustrations/success.svg',
};

export function getIllustration(type: keyof typeof illustrations): string {
  return illustrations[type] || illustrations.emptyBox;
}
