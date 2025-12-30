/**
 * Application Configuration Constants
 */

// Navigation items for sidebar
export interface NavItem {
  label: string;
  icon: string;
  route: string;
  roles?: ('admin' | 'business_owner')[];
  children?: NavItem[];
  badge?: string;
}

export const MAIN_NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    icon: 'layout-dashboard',
    route: '/dashboard',
  },
  {
    label: 'Businesses',
    icon: 'building-2',
    route: '/businesses',
    roles: ['admin'],
    children: [
      { label: 'All Businesses', icon: 'list', route: '/businesses' },
      { label: 'Pending Approval', icon: 'clock', route: '/businesses/pending', badge: 'new' },
    ]
  },
  {
    label: 'My Business',
    icon: 'store',
    route: '/my-business',
    roles: ['business_owner'],
  },
  {
    label: 'Tools',
    icon: 'wrench',
    route: '/tools',
  },
  {
    label: 'Analytics',
    icon: 'chart-bar',
    route: '/analytics',
  },
  {
    label: 'Settings',
    icon: 'settings',
    route: '/settings',
  },
];

// Indian cities for dropdown
export const INDIAN_CITIES = [
  'Mumbai',
  'Delhi',
  'Bangalore',
  'Hyderabad',
  'Chennai',
  'Kolkata',
  'Pune',
  'Ahmedabad',
  'Jaipur',
  'Lucknow',
  'Surat',
  'Kanpur',
  'Nagpur',
  'Indore',
  'Thane',
  'Bhopal',
  'Visakhapatnam',
  'Patna',
  'Vadodara',
  'Ghaziabad',
  'Ludhiana',
  'Agra',
  'Nashik',
  'Faridabad',
  'Meerut',
  'Rajkot',
  'Varanasi',
  'Srinagar',
  'Aurangabad',
  'Dhanbad',
  'Amritsar',
  'Allahabad',
  'Ranchi',
  'Howrah',
  'Coimbatore',
  'Jabalpur',
  'Gwalior',
  'Vijayawada',
  'Jodhpur',
  'Madurai',
  'Raipur',
  'Kota',
  'Chandigarh',
  'Guwahati',
  'Solapur',
  'Hubli',
  'Mysore',
  'Tiruchirappalli',
  'Bareilly',
  'Aligarh',
];

// Business categories for registration
export const BUSINESS_CATEGORIES = [
  { value: 'cafe', label: 'Cafe / Coffee Shop', domain: 'food_beverage' },
  { value: 'restaurant', label: 'Restaurant', domain: 'food_beverage' },
  { value: 'bar', label: 'Bar / Pub', domain: 'food_beverage' },
  { value: 'cloud_kitchen', label: 'Cloud Kitchen', domain: 'food_beverage' },
  { value: 'clinic', label: 'Clinic', domain: 'healthcare' },
  { value: 'dental_clinic', label: 'Dental Clinic', domain: 'healthcare' },
  { value: 'hospital', label: 'Hospital', domain: 'healthcare' },
  { value: 'pharmacy', label: 'Pharmacy', domain: 'healthcare' },
  { value: 'salon', label: 'Salon', domain: 'services' },
  { value: 'spa', label: 'Spa', domain: 'services' },
  { value: 'gym', label: 'Gym / Fitness Center', domain: 'services' },
  { value: 'fashion', label: 'Fashion Store', domain: 'retail' },
  { value: 'electronics', label: 'Electronics Store', domain: 'retail' },
  { value: 'grocery', label: 'Grocery Store', domain: 'retail' },
];

// Phone number validation regex (Indian)
export const PHONE_REGEX = /^\+91[6-9]\d{9}$/;

// Email validation regex
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// URL validation regex
export const URL_REGEX = /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/;

// Date formats
export const DATE_FORMATS = {
  display: 'dd MMM yyyy',
  displayWithTime: 'dd MMM yyyy, HH:mm',
  api: 'yyyy-MM-dd\'T\'HH:mm:ss\'Z\'',
  input: 'yyyy-MM-dd',
};

// Toast notification durations (ms)
export const TOAST_DURATIONS = {
  success: 3000,
  error: 5000,
  warning: 4000,
  info: 3000,
};
