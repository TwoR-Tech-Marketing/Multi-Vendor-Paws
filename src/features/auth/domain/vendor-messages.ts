const keys = [
  "suggestionTooLong",
  "hotel_missing_location",
  "hotel_missing_times",
  "hotel_missing_units",
  "walker_home_visit_only",
  "vendor_type_immutable",
  "signup_request_changed",
  "vendor_type_not_available",
  "signup_missing_category",
  "signup_missing_service_area",
  "signup_missing_name",
  "signup_missing_description",
  "signup_missing_phone",
  "signup_missing_email",
  "signup_missing_address",
  "products_not_available_for_type",
  "type_restricted",
] as const;

export function vendorMessageKey(error: unknown) {
  if (!error || typeof error !== "object") return undefined;
  const message = "messageKey" in error && error.messageKey
    ? error.messageKey : "message" in error ? error.message : undefined;
  return keys.find(key => key === message);
}
