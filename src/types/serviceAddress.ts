export interface SavedAddress {
  id: string;
  user_id?: string;
  recipient_name: string;
  phone: string;
  alternate_phone?: string;
  address_line1: string;
  address_line2?: string;
  landmark?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  address_type: "home" | "work" | "other" | string;
  latitude: number | null;
  longitude: number | null;
  is_default: boolean;
  created_at?: string;
  updated_at?: string;
  last_used_at?: string;
}

export interface AddressFormValues {
  recipient_name: string;
  phone: string;
  alternate_phone: string;
  address_line1: string;
  address_line2: string;
  landmark: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  address_type: "home" | "work" | "other";
  latitude: string;
  longitude: string;
  is_default: boolean;
}

export interface AddressesPayload {
  success: boolean;
  authenticated?: boolean;
  message?: string;
  addresses: SavedAddress[];
  count: number;
  csrf_token: string;
}

export interface AddressMutationPayload {
  success: boolean;
  authenticated?: boolean;
  message?: string;
  address?: SavedAddress;
  addresses: SavedAddress[];
  csrf_token: string;
}
