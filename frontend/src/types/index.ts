export type UserRole = "SUPER_ADMIN" | "EMPLOYEE";

export interface AuthUser {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: UserRole;
  phone: string;
  employee_id: number | null;
  employee_code: string | null;
  can_override_price: boolean;
}

export interface Employee {
  id: number;
  user: number;
  employee_code: string;
  email: string;
  first_name: string;
  last_name: string;
  full_name: string;
  role: UserRole;
  department: string;
  designation: string;
  manager: number | null;
  manager_name: string;
  phone: string;
  can_override_price: boolean;
  is_active: boolean;
  password?: string;
}

export interface Customer {
  id: number;
  name: string;
  mobile: string;
  email: string;
  address: string;
  followup_employee: number | null;
  followup_employee_name: string;
  notes: string;
  is_active: boolean;
  itinerary_count?: number;
  created_at?: string;
}

export interface Destination {
  id: number;
  name: string;
  state: string;
  country: string;
  description: string;
  cover_image: string | null;
  is_active: boolean;
  place_count?: number;
}

export interface MediaImage {
  id: number;
  image: string;
  caption: string;
  sort_order: number;
}

export interface TouristPlace {
  id: number;
  destination: number;
  destination_name: string;
  name: string;
  description: string;
  location: string;
  approximate_duration: string;
  opening_hours: string;
  notes: string;
  is_active: boolean;
  images: MediaImage[];
}

export interface HotelRoomType {
  id?: number;
  room_category: string;
  sharing_type: string;
  price: string | number;
  meal_plan: string;
  is_active?: boolean;
}

export interface Hotel {
  id: number;
  destination: number;
  destination_name: string;
  name: string;
  address: string;
  facilities: string[];
  description: string;
  is_active: boolean;
  images: MediaImage[];
  room_types: HotelRoomType[];
}

export interface Vehicle {
  id: number;
  name: string;
  vehicle_type: string;
  seating_capacity: number;
  pricing_details: string;
  base_price: string | number;
  description: string;
  is_active: boolean;
  images: MediaImage[];
}

export interface Restaurant {
  id: number;
  destination: number;
  destination_name: string;
  name: string;
  food_category: string;
  description: string;
  image: string | null;
  is_active: boolean;
}

export interface Activity {
  id: number;
  destination: number;
  destination_name: string;
  name: string;
  description: string;
  price: string | number;
  image: string | null;
  is_active: boolean;
}

export interface PackageItem {
  id: number;
  destination: number;
  destination_name: string;
  name: string;
  duration: string;
  description: string;
  included_services: string[];
  package_price: string | number;
  image: string | null;
  is_active: boolean;
}

export interface BankAccount {
  id: string;
  label: string;
  beneficiary_name: string;
  bank_name: string;
  account_no: string;
  ifsc_code: string;
  currency: string;
  branch_address: string;
  is_default?: boolean;
}

export interface CompanySetting {
  id?: number;
  company_name: string;
  tagline: string;
  legal_entity_name: string;
  logo: string | null;
  address: string;
  phone: string;
  mobile: string;
  email: string;
  website: string;
  gstin: string;
  support_contact: string;
  services_summary: string[];
  bank_accounts: BankAccount[];
  default_payment_methods: string;
  default_payment_terms: string[];
  default_cancellation_notes: string[];
  default_cancellation_rules: { days_prior: string; charge_percentage: string }[];
  default_inclusions: string[];
  default_exclusions: string[];
  default_important_notes: string[];
}

export interface ItineraryPlace {
  id?: number;
  tourist_place: number | null;
  name: string;
  description: string;
  location: string;
  duration: string;
  notes: string;
  images: string[];
  sort_order: number;
}

export interface ItineraryDay {
  id?: number;
  day_number: number;
  date: string | null;
  title: string;
  starting_location: string;
  pickup_details: string;
  transfer_details: string;
  activities_summary: string;
  breakfast_details: string;
  lunch_details: string;
  dinner_details: string;
  hotel_checkin: string;
  hotel_checkout: string;
  night_stay: string;
  notes: string;
  places: ItineraryPlace[];
}

export interface ItineraryHotel {
  id?: number;
  hotel: number | null;
  hotel_name: string;
  destination_name: string;
  room_category: string;
  sharing_basis: string;
  number_of_rooms: number;
  number_of_nights: number;
  check_in_date: string | null;
  check_out_date: string | null;
  meal_plan: string;
  facilities: string[];
  description: string;
  images: string[];
  additional_details: string;
  sort_order: number;
}

export interface ItineraryVehicle {
  id?: number;
  vehicle: number | null;
  vehicle_type: string;
  vehicle_name: string;
  seating_capacity: number;
  pickup_location: string;
  drop_location: string;
  dep_time?: string;
  arr_time?: string;
  schedule_legs?: any[];
  transportation_details: string;
  transport_price: string | number;
  additional_notes: string;
}

export interface ItineraryCost {
  pricing_mode: "PER_PERSON" | "GROUP" | "CUSTOM";
  passengers_summary: string;
  accommodation_label: string;
  transportation_label: string;
  food_label: string;
  additional_activities_label: string;
  accommodation_cost: string | number;
  transportation_cost: string | number;
  food_cost: string | number;
  package_cost: string | number;
  additional_activities_cost: string | number;
  gst_percentage: string | number;
  gst_amount: string | number;
  other_charges: string | number;
  discount: string | number;
  final_total: string | number;
  per_person_cost: string | number;
  manual_override: boolean;
  override_reason: string;
  currency: string;
}

export interface ItineraryTerm {
  id?: number;
  category: "NOTE" | "PAYMENT_TERM" | "CANCELLATION_NOTE" | "CANCELLATION_RULE" | "GENERAL_TERM";
  title: string;
  content: string;
  days_prior: string;
  charge_percentage: string;
  sort_order: number;
}

export interface ConsistencyWarning {
  code: string;
  field: string;
  severity: string;
  message: string;
}

export interface Itinerary {
  id?: number;
  itinerary_code?: string;
  title: string;
  short_description: string;
  cover_image?: string | null;
  customer: number | "";
  customer_name?: string;
  customer_mobile?: string;
  customer_email?: string;
  followup_employee: number | null;
  followup_employee_name?: string;
  template: number | null;
  template_name?: string;
  starting_location: string;
  destination: number | null;
  destination_name: string;
  start_date: string | null;
  end_date: string | null;
  number_of_days: number;
  number_of_nights: number;
  adults: number;
  children: number;
  infants: number;
  travel_type: string;
  special_requirements: string;
  welcome_message: string;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  show_bank_details: boolean;
  selected_bank_account: BankAccount | Record<string, never>;
  payment_methods_text: string;
  closing_note?: string;
  consistency_warnings?: ConsistencyWarning[];
  consistency_confirmed?: boolean;
  current_version?: number;
  active_share_token?: string | null;
  days: ItineraryDay[];
  hotels: ItineraryHotel[];
  vehicles: ItineraryVehicle[];
  cost: ItineraryCost;
  inclusions: { text: string; sort_order: number }[];
  exclusions: { text: string; sort_order: number }[];
  terms: ItineraryTerm[];
  updated_at?: string;
  created_at?: string;
}

export interface PublicItinerarySnapshot {
  itinerary_code: string;
  version: number;
  template_slug: string;
  company: {
    company_name: string;
    tagline: string;
    legal_entity_name: string;
    logo: string;
    address: string;
    phone: string;
    mobile: string;
    email: string;
    website: string;
    gstin: string;
    support_contact: string;
    services_summary: string[];
  };
  trip: {
    title: string;
    short_description: string;
    cover_image: string;
    customer_name: string;
    followup_person: string;
    starting_location: string;
    destination_name: string;
    start_date: string | null;
    end_date: string | null;
    number_of_days: number;
    number_of_nights: number;
    adults: number;
    children: number;
    infants: number;
    travel_type: string;
    special_requirements: string;
    welcome_message: string;
  };
  days: ItineraryDay[];
  hotels: ItineraryHotel[];
  vehicles: ItineraryVehicle[];
  tariff: ItineraryCost;
  inclusions: string[];
  exclusions: string[];
  important_notes: string[];
  payment_terms: string[];
  payment_methods_text: string;
  closing_note?: string;
  show_bank_details: boolean;
  bank_details: BankAccount | null;
  cancellation_notes: string[];
  cancellation_rules: { title: string; content: string; days_prior: string; charge_percentage: string }[];
  general_terms: string[];
}

export interface SharedLinkItem {
  id: number;
  itinerary: number;
  itinerary_code: string;
  itinerary_title: string;
  customer_name: string;
  destination_name: string;
  token: string;
  share_url: string;
  status: "ACTIVE" | "DISABLED";
  expires_at: string | null;
  total_views: number;
  unique_views: number;
  last_viewed_at: string | null;
  published_at: string;
}

export interface TemplateItem {
  id: number;
  name: string;
  slug: string;
  description: string;
  preview_image: string | null;
  is_default: boolean;
  is_active: boolean;
  config?: {
    primary?: string;
    accent?: string;
    highlight?: string;
    bg?: string;
  };
}
