import type {
  AuthResponse,
  DashboardSummary,
  DailyCashSession,
  InvoiceData,
  LedgerEntry,
  MoneyTransaction,
  OnlineOrder,
  PosSale,
  Product,
  PurchaseRecord,
  SavedAddress,
  ShopSettings,
  StockMovement,
  UserProfile,
} from './types.js';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status = 400, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getToken?: () => Promise<string | null> | string | null;
}

export class FeniApiClient {
  private baseUrl: string;
  private getToken?: () => Promise<string | null> | string | null;

  constructor(config: ApiClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, '');
    this.getToken = config.getToken;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const token = this.getToken ? await this.getToken() : null;
    const headers: Record<string, string> = {
      ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    const text = await res.text();
    let parsed: any = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = { error: text || res.statusText };
    }

    if (!res.ok) {
      throw new ApiError(
        parsed?.error || parsed?.message || `HTTP ${res.status}`,
        res.status,
        parsed?.code,
        parsed?.details,
      );
    }

    return parsed as T;
  }

  // Auth
  async loginWithPassword(identifier: string, password: string): Promise<AuthResponse> {
    return this.request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
  }

  async loginWithDemoPin(pin: string, role?: string): Promise<AuthResponse> {
    return this.request<AuthResponse>('/api/auth/demo-pin', {
      method: 'POST',
      body: JSON.stringify({ pin, role }),
    });
  }

  async registerCustomer(payload: {
    name: string;
    phone: string;
    email?: string;
    password: string;
  }): Promise<AuthResponse> {
    return this.request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getMe(): Promise<{ user: UserProfile }> {
    return this.request<{ user: UserProfile }>('/api/auth/me');
  }

  // Public Catalog & Settings
  async getSettings(): Promise<ShopSettings> {
    return this.request<ShopSettings>('/api/settings');
  }

  async getProducts(params?: {
    q?: string;
    category?: string;
    size?: string;
    grade?: string;
    minPrice?: number;
    maxPrice?: number;
    inStock?: boolean;
    featured?: boolean;
    sort?: 'newest' | 'price_asc' | 'price_desc';
    includeAll?: boolean;
    status?: string;
  }): Promise<{ products: Product[] }> {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          qs.set(k, String(v));
        }
      });
    }
    const query = qs.toString();
    return this.request<{ products: Product[] }>(`/api/products${query ? `?${query}` : ''}`);
  }

  async getProductBySlug(slug: string): Promise<{ product: Product }> {
    return this.request<{ product: Product }>(`/api/products/${encodeURIComponent(slug)}`);
  }

  // Checkout & Customer Orders
  async createOrder(payload: Record<string, unknown>): Promise<{ order: OnlineOrder }> {
    return this.request<{ order: OnlineOrder }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getBkashGatewayStatus(): Promise<{
    gatewayConfigured: boolean;
    merchantNumber: string;
    accountType: string;
  }> {
    return this.request('/api/payments/bkash/status');
  }

  async createBkashGatewayPayment(payload: {
    orderId?: string;
    checkoutPayload?: Record<string, unknown>;
  }): Promise<{ order: OnlineOrder; paymentID: string; bkashURL: string }> {
    return this.request('/api/payments/bkash/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async requestTrackingOtp(orderRef: string, phone: string): Promise<{ message: string; demoOtp?: string }> {
    return this.request('/api/orders/track/request-otp', {
      method: 'POST',
      body: JSON.stringify({ orderRef, phone }),
    });
  }

  async trackOrder(params: {
    orderRef: string;
    token?: string;
    phone?: string;
    otp?: string;
  }): Promise<{ order: OnlineOrder }> {
    const qs = new URLSearchParams();
    qs.set('orderRef', params.orderRef);
    if (params.token) qs.set('token', params.token);
    if (params.phone) qs.set('phone', params.phone);
    if (params.otp) qs.set('otp', params.otp);
    return this.request<{ order: OnlineOrder }>(`/api/orders/track?${qs.toString()}`);
  }

  async getMyOrders(): Promise<{ orders: OnlineOrder[] }> {
    return this.request<{ orders: OnlineOrder[] }>('/api/orders/my');
  }

  async submitOrderRequest(
    orderId: string,
    payload: { requestType: 'cancel' | 'return'; reason: string; trackingToken?: string },
  ): Promise<{ order: OnlineOrder }> {
    return this.request<{ order: OnlineOrder }>(`/api/orders/${orderId}/request`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getSavedAddresses(): Promise<{ addresses: SavedAddress[] }> {
    return this.request<{ addresses: SavedAddress[] }>('/api/addresses');
  }

  async saveAddress(payload: Omit<SavedAddress, 'id' | 'userId'>): Promise<{ address: SavedAddress }> {
    return this.request<{ address: SavedAddress }>('/api/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async deleteAddress(id: string): Promise<{ ok: boolean }> {
    return this.request<{ ok: boolean }>(`/api/addresses/${id}`, { method: 'DELETE' });
  }

  // Admin: Dashboard & Settings
  async getDashboardSummary(fromDate?: string, toDate?: string): Promise<DashboardSummary> {
    const qs = new URLSearchParams();
    if (fromDate) qs.set('fromDate', fromDate);
    if (toDate) qs.set('toDate', toDate);
    const q = qs.toString();
    return this.request<DashboardSummary>(`/api/admin/dashboard${q ? `?${q}` : ''}`);
  }

  async updateSettings(payload: Partial<ShopSettings>): Promise<ShopSettings> {
    return this.request<ShopSettings>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  }

  // Admin: Products
  async saveProduct(payload: Record<string, unknown>, productId?: string): Promise<{ product: Product }> {
    return this.request<{ product: Product }>(
      productId ? `/api/admin/products/${productId}` : '/api/admin/products',
      {
        method: productId ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      },
    );
  }

  async quickUpdateProduct(
    productId: string,
    payload: { status?: 'draft' | 'active' | 'archived'; featured?: boolean },
  ): Promise<{ product: Product }> {
    return this.request<{ product: Product }>(`/api/admin/products/${productId}/quick`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  async bulkUpdateProductStatus(
    productIds: string[],
    status: 'draft' | 'active' | 'archived',
  ): Promise<{ updated: number; status: string }> {
    return this.request('/api/admin/products/bulk-status', {
      method: 'POST',
      body: JSON.stringify({ productIds, status }),
    });
  }

  async deleteOrArchiveProduct(productId: string): Promise<{ action: 'deleted' | 'archived'; message: string }> {
    return this.request(`/api/admin/products/${productId}`, {
      method: 'DELETE',
    });
  }

  async uploadImage(file: File | Blob, filename = 'upload.png'): Promise<{ url: string }> {
    const form = new FormData();
    form.append('file', file, filename);
    return this.request<{ url: string }>('/api/admin/upload', {
      method: 'POST',
      body: form,
    });
  }

  async importProductsCsv(csvText: string): Promise<{ created: number; updated: number; errors: string[] }> {
    return this.request('/api/admin/products/import-csv', {
      method: 'POST',
      body: JSON.stringify({ csvText }),
    });
  }

  // Admin: Orders
  async getAdminOrders(params?: {
    status?: string;
    paymentMethod?: string;
    q?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<{ orders: OnlineOrder[] }> {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
    }
    const q = qs.toString();
    return this.request<{ orders: OnlineOrder[] }>(`/api/admin/orders${q ? `?${q}` : ''}`);
  }

  async updateOrderStatus(
    orderId: string,
    payload: { status: string; note?: string },
  ): Promise<{ order: OnlineOrder }> {
    return this.request<{ order: OnlineOrder }>(`/api/admin/orders/${orderId}/status`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async verifyOrderPayment(
    orderId: string,
    paymentId: string,
    payload: { action: 'verify' | 'reject'; reason?: string; accountType?: string },
  ): Promise<{ order: OnlineOrder }> {
    return this.request<{ order: OnlineOrder }>(
      `/api/admin/orders/${orderId}/payments/${paymentId}/verify`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  }

  async resolveOrderRequest(
    orderId: string,
    requestId: string,
    payload: {
      decision: 'approved' | 'rejected';
      staffNote?: string;
      restockQty?: number;
      refundAmount?: number;
      refundAccount?: string;
    },
  ): Promise<{ order: OnlineOrder }> {
    return this.request<{ order: OnlineOrder }>(
      `/api/admin/orders/${orderId}/requests/${requestId}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  }

  // Admin: POS
  async getPosSales(params?: { fromDate?: string; toDate?: string; q?: string }): Promise<{ sales: PosSale[] }> {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
    }
    const q = qs.toString();
    return this.request<{ sales: PosSale[] }>(`/api/admin/pos/sales${q ? `?${q}` : ''}`);
  }

  async createPosSale(payload: Record<string, unknown>): Promise<{ sale: PosSale }> {
    return this.request<{ sale: PosSale }>('/api/admin/pos/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Admin: Inventory & Purchases
  async getPurchases(): Promise<{ purchases: PurchaseRecord[] }> {
    return this.request<{ purchases: PurchaseRecord[] }>('/api/admin/purchases');
  }

  async createPurchase(payload: Record<string, unknown>): Promise<{ purchase: PurchaseRecord }> {
    return this.request<{ purchase: PurchaseRecord }>('/api/admin/purchases', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getStockMovements(params?: {
    variantId?: string;
    movementType?: string;
    fromDate?: string;
    toDate?: string;
  }): Promise<{ movements: StockMovement[] }> {
    const qs = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v) qs.set(k, v);
      });
    }
    const q = qs.toString();
    return this.request<{ movements: StockMovement[] }>(`/api/admin/stock-movements${q ? `?${q}` : ''}`);
  }

  async createStockAdjustment(payload: {
    variantId: string;
    movementType: 'adjustment' | 'damage';
    qtyChange: number;
    reason: string;
  }): Promise<{ movement: StockMovement }> {
    return this.request<{ movement: StockMovement }>('/api/admin/stock-adjustments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Admin: Ledger
  async getLedgerEntries(ledgerType?: 'receivable' | 'payable'): Promise<{ entries: LedgerEntry[] }> {
    const q = ledgerType ? `?ledgerType=${ledgerType}` : '';
    return this.request<{ entries: LedgerEntry[] }>(`/api/admin/ledger${q}`);
  }

  async createManualLedger(payload: Record<string, unknown>): Promise<{ entry: LedgerEntry }> {
    return this.request<{ entry: LedgerEntry }>('/api/admin/ledger', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async settleLedgerEntry(entryId: string, payload: Record<string, unknown>): Promise<{ entry: LedgerEntry }> {
    return this.request<{ entry: LedgerEntry }>(`/api/admin/ledger/${entryId}/settle`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async reverseLedgerSettlement(
    entryId: string,
    settlementId: string,
    reason: string,
  ): Promise<{ entry: LedgerEntry }> {
    return this.request<{ entry: LedgerEntry }>(
      `/api/admin/ledger/${entryId}/settlements/${settlementId}/reverse`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
    );
  }

  // Admin: Money & Daily Cash
  async getMoneyOverview(params?: { fromDate?: string; toDate?: string }): Promise<{
    accounts: DashboardSummary['accountBalances'];
    transactions: MoneyTransaction[];
    dailyCashSessions: DailyCashSession[];
  }> {
    const qs = new URLSearchParams();
    if (params?.fromDate) qs.set('fromDate', params.fromDate);
    if (params?.toDate) qs.set('toDate', params.toDate);
    const q = qs.toString();
    return this.request(`/api/admin/money${q ? `?${q}` : ''}`);
  }

  async recordMoneyTransaction(payload: Record<string, unknown>): Promise<{ transaction: MoneyTransaction }> {
    return this.request('/api/admin/money/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async submitDailyCash(payload: Record<string, unknown>): Promise<{ session: DailyCashSession }> {
    return this.request('/api/admin/money/daily-cash', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Invoices & Reports
  async getInvoice(type: 'online' | 'pos', id: string, token?: string): Promise<{ invoice: InvoiceData }> {
    const q = token ? `?token=${encodeURIComponent(token)}` : '';
    return this.request<{ invoice: InvoiceData }>(`/api/invoices/${type}/${id}${q}`);
  }

  async getReports(fromDate?: string, toDate?: string): Promise<{
    summary: DashboardSummary;
    collectionsByMethod: { method: string; amount: number }[];
    topProducts: { sku: string; productNameBn: string; variantLabel: string; qtySold: number; revenue: number }[];
    expenses: MoneyTransaction[];
    purchases: PurchaseRecord[];
    movements: StockMovement[];
    dues: LedgerEntry[];
  }> {
    const qs = new URLSearchParams();
    if (fromDate) qs.set('fromDate', fromDate);
    if (toDate) qs.set('toDate', toDate);
    const q = qs.toString();
    return this.request(`/api/admin/reports${q ? `?${q}` : ''}`);
  }
}
