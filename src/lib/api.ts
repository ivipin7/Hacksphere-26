const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Get stored auth token
const getAuthToken = () => localStorage.getItem('token');

// Helper for making authenticated requests
async function fetchWithAuth(url: string, options: RequestInit = {}) {
  const token = getAuthToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Request failed' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return response.json();
}

// Types matching backend responses
export interface Product {
  _id: string;
  productId?: string;  // Unique hash ID for deduplication
  name: string;
  image: string;
  platform: 'Amazon' | 'Flipkart' | 'Zepto' | 'BigBasket' | 'Blinkit' | 'Meesho' | 'Swiggy' | 'Nykaa' | 'Other';
  platformUrl?: string;
  price: string;
  complianceScore: number;
  status: 'compliant' | 'non-compliant' | 'warning' | 'pending';
  mrp: string;
  netQuantity: string;
  manufacturer: string;
  countryOfOrigin: string;
  dateOfManufacture: string;
  expiryDate?: string;
  fssaiLicense?: string;
  customerCare?: string;
  packerDetails?: string;
  importerDetails?: string;
  violations: Array<{
    field: string;
    description: string;
    severity: 'critical' | 'warning' | 'info';
  }>;
  scannedAt: string;
  createdAt: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: string;
  token?: string;
}

export interface Scan {
  _id: string;
  keyword: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  platforms: string[];
  productsFound: number;
  productsProcessed: number;
  compliantCount: number;
  nonCompliantCount: number;
  warningCount: number;
  averageScore: number;
  startedAt: string;
  completedAt?: string;
  errorMessage?: string;
  products?: Product[];
}

export interface AnalyticsSummary {
  totalProducts: number;
  compliantCount: number;
  nonCompliantCount: number;
  warningCount: number;
  averageScore: number;
  complianceRate: number;
}

export interface PaginatedResponse<T> {
  success: boolean;
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

// Auth API
export const authApi = {
  register: async (name: string, email: string, password: string) => {
    const result = await fetchWithAuth('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
    if (result.data?.token) {
      localStorage.setItem('token', result.data.token);
    }
    return result.data as User;
  },

  login: async (email: string, password: string) => {
    const result = await fetchWithAuth('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (result.data?.token) {
      localStorage.setItem('token', result.data.token);
    }
    return result.data as User;
  },

  getMe: async () => {
    const result = await fetchWithAuth('/auth/me');
    return result.data as User;
  },

  logout: () => {
    localStorage.removeItem('token');
  },

  isAuthenticated: () => !!getAuthToken(),
};

// Products API
export const productsApi = {
  getAll: async (params?: {
    status?: string;
    platform?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const searchParams = new URLSearchParams();
    if (params?.status) searchParams.set('status', params.status);
    if (params?.platform) searchParams.set('platform', params.platform);
    if (params?.search) searchParams.set('search', params.search);
    if (params?.page) searchParams.set('page', String(params.page));
    if (params?.limit) searchParams.set('limit', String(params.limit));

    const query = searchParams.toString();
    const result = await fetchWithAuth(`/products${query ? `?${query}` : ''}`);
    return result as PaginatedResponse<Product>;
  },

  search: async (keyword: string, platform?: string) => {
    const params = new URLSearchParams({ keyword });
    if (platform) params.set('platform', platform);
    const result = await fetchWithAuth(`/products/search?${params.toString()}`);
    return result.data as Product[];
  },

  getById: async (id: string) => {
    const result = await fetchWithAuth(`/products/${id}`);
    return result.data as Product;
  },

  getViolations: async (page = 1, limit = 20) => {
    const result = await fetchWithAuth(`/products/violations/list?page=${page}&limit=${limit}`);
    return result as PaginatedResponse<Product>;
  },
};

// Analytics API
export const analyticsApi = {
  getSummary: async () => {
    const result = await fetchWithAuth('/analytics/summary');
    return result.data as AnalyticsSummary;
  },

  getDistribution: async () => {
    const result = await fetchWithAuth('/analytics/distribution');
    return result.data as Array<{ name: string; value: number; color: string }>;
  },

  getTopViolations: async (limit = 10) => {
    const result = await fetchWithAuth(`/analytics/violations/top?limit=${limit}`);
    return result.data as Array<{ field: string; count: number }>;
  },

  getPlatformStats: async () => {
    const result = await fetchWithAuth('/analytics/platforms');
    return result.data as Array<{
      platform: string;
      total: number;
      avgScore: number;
      compliant: number;
      nonCompliant: number;
      warnings: number;
      complianceRate: number;
    }>;
  },

  getRecentViolations: async (limit = 10) => {
    const result = await fetchWithAuth(`/analytics/violations/recent?limit=${limit}`);
    return result.data as Product[];
  },

  getTrends: async () => {
    const result = await fetchWithAuth('/analytics/trends');
    return result.data as Array<{
      date: string;
      scanned: number;
      avgScore: number;
      compliant: number;
      nonCompliant: number;
    }>;
  },
};

// Scraper/Surveillance API
export const scraperApi = {
  startScan: async (keyword: string, platforms: string[] = ['Amazon', 'Flipkart'], forceLive = false) => {
    const result = await fetchWithAuth('/scraper/scan', {
      method: 'POST',
      body: JSON.stringify({ keyword, platforms, forceLive }),
    });
    // Response can be either:
    // 1. Cached: { source: 'database', products: [...], productsFound: N }
    // 2. Live: { source: 'live', scanId: '...', status: 'running' }
    return result.data as { 
      scanId: string | null; 
      status: string; 
      message: string; 
      source: 'database' | 'live';
      products?: Product[];
      productsFound?: number;
    };
  },

  // Force a fresh live scrape, ignoring cache
  forceLiveScan: async (keyword: string, platforms: string[] = ['Amazon', 'Flipkart']) => {
    return scraperApi.startScan(keyword, platforms, true);
  },

  getScanStatus: async (scanId: string) => {
    const result = await fetchWithAuth(`/scraper/scan/${scanId}`);
    return result.data as Scan;
  },

  getAllScans: async (page = 1, limit = 20) => {
    const result = await fetchWithAuth(`/scraper/scans?page=${page}&limit=${limit}`);
    return result as PaginatedResponse<Scan>;
  },

  addProduct: async (productData: Partial<Product> & { scanId?: string; imageUrl?: string }) => {
    const result = await fetchWithAuth('/scraper/product', {
      method: 'POST',
      body: JSON.stringify(productData),
    });
    return result.data as Product;
  },
};

// OCR API
export const ocrApi = {
  extractFromUrl: async (imageUrl: string) => {
    const result = await fetchWithAuth('/ocr/extract-url', {
      method: 'POST',
      body: JSON.stringify({ imageUrl }),
    });
    return result.data as {
      extractedFields: Record<string, string>;
      ocrData: { rawText: string; confidence: number };
    };
  },

  analyze: async (imageUrl: string, productName?: string) => {
    const result = await fetchWithAuth('/ocr/analyze', {
      method: 'POST',
      body: JSON.stringify({ imageUrl, productName }),
    });
    return result.data as {
      extractedFields: Record<string, string>;
      ocrData: { rawText: string; confidence: number };
      compliance: {
        complianceScore: number;
        status: string;
        violations: Array<{ field: string; description: string; severity: string }>;
      };
    };
  },
};

// Health check
export const healthCheck = async () => {
  const result = await fetchWithAuth('/health');
  return result as { status: string; timestamp: string };
};

// History API
export interface ProductHistoryEntry {
  _id: string;
  productId: string;
  productName: string;
  platform: string;
  changeType: 'created' | 'updated' | 'price_change' | 'compliance_change' | 'field_update';
  changedFields: Array<{
    field: string;
    oldValue: any;
    newValue: any;
  }>;
  oldComplianceScore: number | null;
  newComplianceScore: number | null;
  oldPrice: string;
  newPrice: string;
  oldStatus: string;
  newStatus: string;
  summary: string;
  detectedAt: string;
  createdAt: string;
}

export interface HistoryStats {
  byType: Record<string, number>;
  daily: Array<{ _id: string; count: number }>;
  total: number;
}

export const historyApi = {
  getRecent: async (params?: { limit?: number; platform?: string; changeType?: string; days?: number }) => {
    const searchParams = new URLSearchParams();
    if (params?.limit) searchParams.set('limit', String(params.limit));
    if (params?.platform) searchParams.set('platform', params.platform);
    if (params?.changeType) searchParams.set('changeType', params.changeType);
    if (params?.days) searchParams.set('days', String(params.days));
    const query = searchParams.toString();
    const result = await fetchWithAuth(`/history${query ? `?${query}` : ''}`);
    return result.data as ProductHistoryEntry[];
  },

  getStats: async (days = 7) => {
    const result = await fetchWithAuth(`/history/stats?days=${days}`);
    return result.data as HistoryStats;
  },

  getProductHistory: async (productId: string, limit = 50) => {
    const result = await fetchWithAuth(`/history/product/${productId}?limit=${limit}`);
    return result as { product: Product | null; count: number; data: ProductHistoryEntry[] };
  },

  getTimeline: async (days = 7) => {
    const result = await fetchWithAuth(`/history/timeline?days=${days}`);
    return result.data as Array<{
      _id: string;
      types: Array<{ type: string; count: number; samples: any[] }>;
      totalChanges: number;
    }>;
  },

  exportCsv: async (days = 30) => {
    try {
      const response = await fetch(`${API_BASE}/history/export?days=${days}&format=csv`);
      if (!response.ok) throw new Error('Export failed');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `product-history-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export error:', error);
      // Fallback to window.open
      window.open(`${API_BASE}/history/export?days=${days}&format=csv`, '_blank');
    }
  },
};
