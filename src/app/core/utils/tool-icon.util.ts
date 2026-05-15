/**
 * Tool Icon Utility
 * Shared icon mapping for tool display across components.
 */
import { Tool, getToolCategoryIcon } from '@core/models/tool.model';

const ICON_MAP: Record<string, string> = {
  'building': '🏢',
  'help-circle': '❓',
  'file-text': '📄',
  'tag': '🏷️',
  'utensils': '🍽️',
  'wifi': '📶',
  'stethoscope': '🩺',
  'shopping-bag': '🛍️',
  'chart': '📊',
  'tool': '🔧',
  'search': '🔍',
  'scale': '⚖️',
  'calculator': '🧮',
  'document': '📑',
  'gavel': '⚖️',
};

export function getToolIcon(tool: Tool): string {
  if (tool.icon) {
    return ICON_MAP[tool.icon] || getToolCategoryIcon(tool.category as any);
  }
  return getToolCategoryIcon(tool.category as any);
}
