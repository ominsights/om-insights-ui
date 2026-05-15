/**
 * Avatar Utilities
 * Generate beautiful gradient avatars
 */

export function getGradientForName(name: string): string {
  const gradients = [
    'from-blue-500 to-purple-600',
    'from-emerald-500 to-teal-600',
    'from-orange-500 to-red-600',
    'from-pink-500 to-rose-600',
    'from-indigo-500 to-blue-600',
    'from-amber-500 to-orange-600',
    'from-cyan-500 to-blue-600',
    'from-violet-500 to-purple-600',
  ];
  
  // Generate consistent gradient based on name
  const hash = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return gradients[hash % gradients.length];
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map(word => word.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('');
}

export function getBusinessIcon(category: string): string {
  const icons: Record<string, string> = {
    'food_beverage': 'utensils',
    'retail': 'shopping-bag',
    'services': 'briefcase',
    'healthcare': 'heart-pulse',
    'education': 'graduation-cap',
    'technology': 'cpu',
    'real_estate': 'home',
    'automotive': 'car',
    'beauty_wellness': 'sparkles',
    'entertainment': 'film',
    'other': 'store',
  };
  
  return icons[category] || 'store';
}
