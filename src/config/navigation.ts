import type { NavSectionId } from '../types/analytics';

export interface NavItemConfig {
  id: NavSectionId;
  label: string;
  shortDescription: string;
  group: 'workspace' | 'intelligence' | 'system';
}

export const NAV_ITEMS: NavItemConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortDescription: 'Workspace overview, capabilities, and recent activity',
    group: 'workspace',
  },
  {
    id: 'upload',
    label: 'Upload Dataset',
    shortDescription: 'Import CSV and Excel spreadsheets for inspection',
    group: 'workspace',
  },
  {
    id: 'profiling',
    label: 'Data Profiling',
    shortDescription: 'Column schema, data types, completeness, and previews',
    group: 'workspace',
  },
  {
    id: 'recommendations',
    label: 'AI Recommendations',
    shortDescription: 'Gemini-guided machine learning model selection',
    group: 'intelligence',
  },
  {
    id: 'statistics',
    label: 'Statistical Analysis',
    shortDescription: 'Hypothesis tests, distributions, and correlation plans',
    group: 'intelligence',
  },
  {
    id: 'insights',
    label: 'Business Insights',
    shortDescription: 'Executive findings and strategic recommendations',
    group: 'intelligence',
  },
  {
    id: 'reports',
    label: 'Reports',
    shortDescription: 'Structured executive summaries and exportable briefs',
    group: 'system',
  },
  {
    id: 'settings',
    label: 'Settings',
    shortDescription: 'Analysis defaults, export format, and workspace preferences',
    group: 'system',
  },
];

export const NAV_GROUPS: { id: NavItemConfig['group']; label: string }[] = [
  { id: 'workspace', label: 'Data Workspace' },
  { id: 'intelligence', label: 'Analytics & AI' },
  { id: 'system', label: 'Output & Preferences' },
];

export function getNavItem(id: NavSectionId): NavItemConfig {
  return NAV_ITEMS.find((item) => item.id === id) ?? NAV_ITEMS[0];
}
