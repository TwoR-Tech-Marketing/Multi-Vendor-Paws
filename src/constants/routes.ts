export const PORTAL_ORIGIN = "https://vendor.tenderpaws.store";

export const Routes = {
  home: "/",
  accountDeletionInfo: "/account-deletion",
  auth: {
    login: "/login",
    register: "/register",
    forgotPassword: "/forgot-password",
  },
  vendor: {
    dashboard: "/dashboard",
    profile: "/profile",
    /** The services of the vendor, on the profile page. */
    services: "/profile#services",
    products: "/products",
    productNew: "/products/new",
    productEdit: (productId: string) => `/products/${productId}/edit`,
    productDetail: (productId: string) => `/products/${productId}`,
    orders: "/orders",
    orderDetail: (orderId: string) => `/orders/${orderId}`,
    earnings: "/earnings",
    payouts: "/earnings/payouts",
    deal: "/earnings/deal",
    settings: "/settings",
    coverage: "/settings/coverage",
    accountDeletion: "/settings/delete-account",
    notifications: "/notifications",
    branches: "/branches",
    branchDetail: (branchId: string) => `/branches/${encodeURIComponent(branchId)}`,
    branchAvailability: (branchId: string) =>
      `/branches/${encodeURIComponent(branchId)}/availability`,
    coupons: "/coupons",
    couponDetail: (couponId: string) => `/coupons/${encodeURIComponent(couponId)}`,
    stayUnits: (id: string) => `/branches/${encodeURIComponent(id)}/units`,
    stayCalendar: (id: string) => `/branches/${encodeURIComponent(id)}/nights`,
    stays: "/stays",
    stayDetail: (id: string) => `/stays/${encodeURIComponent(id)}`,
    appointments: "/appointments",
    appointmentDetail: (appointmentId: string) =>
      `/appointments/${encodeURIComponent(appointmentId)}`,
    reviews: "/reviews",
    telehealth: "/telehealth",
    telehealthChat: (sessionId: string) => `/telehealth/${encodeURIComponent(sessionId)}`,
  },
} as const;
