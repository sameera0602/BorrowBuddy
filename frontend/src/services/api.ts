export const SERVER_BASE = (
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined" && window.location.origin ? window.location.origin : "http://localhost:5000")
).replace(/\/$/, "");
export const API_BASE = `${SERVER_BASE}/api`;

export function getAssetUrl(path: string | null | undefined): string {
  if (!path) return "/demo-items/books-notes.svg";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  if (path.startsWith("/demo-items/")) return path;
  return `${SERVER_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

async function request<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const headers = new Headers(options.headers || {});

  // Pass stored token in Authorization header for cross-domain support
  const storedToken = localStorage.getItem("bb_token");
  if (storedToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${storedToken}`);
  }

  // Do not set Content-Type if sending FormData
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include"
  });

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Server responded with status ${response.status}`);
  }

  // Cache token if returned in response
  if (data?.token) {
    localStorage.setItem("bb_token", data.token);
  }

  if (!response.ok || data.success === false) {
    if (response.status === 401 && endpoint !== "/auth/login") {
      localStorage.removeItem("bb_token");
    }
    throw new Error(data.message || `Request failed (${response.status})`);
  }

  return data;
}

export const api = {
  // Auth
  register: (fullName: string, collegeEmail: string) =>
    request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ fullName, collegeEmail })
    }),

  verifyOtp: (collegeEmail: string, otp: string) =>
    request("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ collegeEmail, otp })
    }),

  setPassword: (signupToken: string, password: string) =>
    request("/auth/set-password", {
      method: "POST",
      body: JSON.stringify({ signupToken, password })
    }),

  login: (collegeEmail: string, password: string) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ collegeEmail, password })
    }),

  logout: async () => {
    try {
      return await request("/auth/logout", {
        method: "POST"
      });
    } finally {
      localStorage.removeItem("bb_token");
    }
  },

  getMe: () =>
    request("/auth/me", {
      method: "GET"
    }),

  checkUser: (emailOrId: string) =>
    request("/auth/check-user", {
      method: "POST",
      body: JSON.stringify({ emailOrId })
    }),

  getConfig: () =>
    request("/auth/config", {
      method: "GET"
    }),

  demoLogin: () =>
    request("/auth/demo-login", {
      method: "POST"
    }),

  registerDirect: (fullName: string, email: string, password: string) =>
    request("/auth/register-direct", {
      method: "POST",
      body: JSON.stringify({ fullName, email, password })
    }),

  resetPasswordDirect: (email: string, password: string) =>
    request("/auth/reset-password-direct", {
      method: "POST",
      body: JSON.stringify({ email, password })
    }),

  forgotPassword: (email: string) =>
    request("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email })
    }),

  verifyResetOtp: (email: string, otp: string) =>
    request("/auth/verify-reset-otp", {
      method: "POST",
      body: JSON.stringify({ email, otp })
    }),

  resetPassword: (resetToken: string, password: string) =>
    request("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ resetToken, password })
    }),

  // Listings
  getListings: (params: { category?: string; condition?: string; minPrice?: string; maxPrice?: string; search?: string } = {}) => {
    const searchParams = new URLSearchParams();
    if (params.category && params.category !== "All") searchParams.set("category", params.category);
    if (params.condition && params.condition !== "all") searchParams.set("condition", params.condition);
    if (params.minPrice) searchParams.set("minPrice", params.minPrice);
    if (params.maxPrice) searchParams.set("maxPrice", params.maxPrice);
    if (params.search) searchParams.set("search", params.search);

    const query = searchParams.toString();
    return request(`/listings${query ? `?${query}` : ""}`, { method: "GET" });
  },

  getListing: (id: number) => request(`/listings/${id}`, { method: "GET" }),

  createListing: (formData: FormData) =>
    request("/listings", {
      method: "POST",
      body: formData
    }),

  deleteListing: (id: number) =>
    request(`/listings/${id}`, {
      method: "DELETE"
    }),

  // Bookings
  createBooking: (data: { listingId: number; startDate: string; endDate: string; borrowerNotes?: string }) =>
    request("/bookings", {
      method: "POST",
      body: JSON.stringify(data)
    }),

  getMyBorrowings: () => request("/bookings/my-borrowings", { method: "GET" }),

  getMyLending: () => request("/bookings/my-lending", { method: "GET" }),

  updateBookingStatus: (bookingId: number, newStatus: string, responseNotes?: string) =>
    request(`/bookings/${bookingId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ newStatus, responseNotes })
    }),

  confirmPickup: (bookingId: number) =>
    request(`/bookings/${bookingId}/confirm-pickup`, {
      method: "POST"
    }),

  confirmReturn: (bookingId: number) =>
    request(`/bookings/${bookingId}/confirm-return`, {
      method: "POST"
    }),

  negotiatePrice: (bookingId: number, agreedPrice: number) =>
    request(`/bookings/${bookingId}/negotiate-price`, {
      method: "POST",
      body: JSON.stringify({ agreedPrice })
    }),

  // Chats
  getConversations: () => request("/chats", { method: "GET" }),

  getMessages: (conversationId: number) =>
    request(`/chats/${conversationId}/messages`, { method: "GET" }),

  sendMessage: (conversationId: number, messageText: string) =>
    request(`/chats/${conversationId}/messages`, {
      method: "POST",
      body: JSON.stringify({ messageText })
    }),

  startItemChat: (listingId: number, initialMessage?: string) =>
    request("/chats/item", {
      method: "POST",
      body: JSON.stringify({ listingId, initialMessage })
    }),

  startDirectChat: (data: { helpRequestId?: number; targetUserId?: number; initialMessage?: string }) =>
    request("/chats/start-direct", {
      method: "POST",
      body: JSON.stringify(data)
    }),

  // Help a Buddy
  getHelpRequests: (params: { category?: string; search?: string } = {}) => {
    const searchParams = new URLSearchParams();
    if (params.category && params.category !== "All") searchParams.set("category", params.category);
    if (params.search) searchParams.set("search", params.search);
    const query = searchParams.toString();
    return request(`/help${query ? `?${query}` : ""}`, { method: "GET" });
  },

  createHelpRequest: (data: { title: string; category: string; description: string; deadline?: string; budget?: number }) =>
    request("/help", {
      method: "POST",
      body: JSON.stringify(data)
    }),

  getMyHelpRequests: () => request("/help/my-requests", { method: "GET" }),

  submitHelpOffer: (requestId: number, data: { message: string; priceQuote: number }) =>
    request(`/help/${requestId}/offers`, {
      method: "POST",
      body: JSON.stringify(data)
    }),

  updateHelpOfferStatus: (offerId: number, newStatus: "accepted" | "declined") =>
    request(`/help/offers/${offerId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ newStatus })
    }),

  // Admin
  getPendingListings: () => request("/admin/listings/pending", { method: "GET" }),

  approveListing: (id: number) =>
    request(`/admin/listings/${id}/approve`, {
      method: "PATCH"
    }),

  rejectListing: (id: number, reason: string) =>
    request(`/admin/listings/${id}/reject`, {
      method: "PATCH",
      body: JSON.stringify({ reason })
    }),

  getAllListingsAdmin: () => request("/admin/listings/all", { method: "GET" }),

  suspendListingAdmin: (id: number, suspend: boolean) =>
    request(`/admin/listings/${id}/suspend`, {
      method: "PATCH",
      body: JSON.stringify({ suspend })
    }),

  getReportsAdmin: () => request("/admin/reports", { method: "GET" }),

  getAuditLogsAdmin: () => request("/admin/audit-logs", { method: "GET" }),

  getHelpRequestsAdmin: () => request("/admin/help-requests", { method: "GET" }),

  updateHelpRequestStatusAdmin: (id: number, status: string) =>
    request(`/admin/help-requests/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    }),

  getAdminConversations: () => request("/admin/conversations", { method: "GET" }),

  getAdminConversationMessages: (id: number) =>
    request(`/admin/conversations/${id}/messages`, { method: "GET" }),

  deleteMessageAdmin: (id: number) =>
    request(`/admin/messages/${id}`, { method: "DELETE" }),

  // Profile
  getProfile: () => request("/profile", { method: "GET" }),

  updateProfile: (data: { phone?: string; department?: string; yearOfStudy?: string; bio?: string }) =>
    request("/profile", {
      method: "PATCH",
      body: JSON.stringify(data)
    }),

  // Reports
  submitReport: (data: { targetType: string; targetId: number; reason: string; details?: string }) =>
    request("/reports", {
      method: "POST",
      body: JSON.stringify(data)
    })
};
