import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  productsApi, 
  analyticsApi, 
  scraperApi, 
  authApi,
  historyApi,
  Product, 
  AnalyticsSummary,
  Scan,
  ProductHistoryEntry,
  HistoryStats
} from '@/lib/api';

// Products hooks
export function useProducts(params?: {
  status?: string;
  platform?: string;
  search?: string;
  page?: number;
  limit?: number;
}) {
  return useQuery({
    queryKey: ['products', params],
    queryFn: () => productsApi.getAll(params),
  });
}

export function useProductSearch(keyword: string, platform?: string) {
  return useQuery({
    queryKey: ['products', 'search', keyword, platform],
    queryFn: () => productsApi.search(keyword, platform),
    enabled: keyword.length > 0,
  });
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: ['products', id],
    queryFn: () => productsApi.getById(id),
    enabled: !!id,
  });
}

export function useViolations(page = 1, limit = 20) {
  return useQuery({
    queryKey: ['violations', page, limit],
    queryFn: () => productsApi.getViolations(page, limit),
  });
}

// Analytics hooks
export function useAnalyticsSummary() {
  return useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsApi.getSummary(),
  });
}

export function useComplianceDistribution() {
  return useQuery({
    queryKey: ['analytics', 'distribution'],
    queryFn: () => analyticsApi.getDistribution(),
  });
}

export function useTopViolations(limit = 10) {
  return useQuery({
    queryKey: ['analytics', 'violations', 'top', limit],
    queryFn: () => analyticsApi.getTopViolations(limit),
  });
}

export function usePlatformStats() {
  return useQuery({
    queryKey: ['analytics', 'platforms'],
    queryFn: () => analyticsApi.getPlatformStats(),
  });
}

export function useRecentViolations(limit = 10) {
  return useQuery({
    queryKey: ['analytics', 'violations', 'recent', limit],
    queryFn: () => analyticsApi.getRecentViolations(limit),
  });
}

export function useComplianceTrends() {
  return useQuery({
    queryKey: ['analytics', 'trends'],
    queryFn: () => analyticsApi.getTrends(),
  });
}

// Scan hooks
export function useScans(page = 1, limit = 20) {
  return useQuery({
    queryKey: ['scans', page, limit],
    queryFn: () => scraperApi.getAllScans(page, limit),
  });
}

export function useScanStatus(scanId: string) {
  return useQuery({
    queryKey: ['scan', scanId],
    queryFn: () => scraperApi.getScanStatus(scanId),
    enabled: !!scanId,
    refetchInterval: (query) => {
      // Poll every 2 seconds if scan is running
      const data = query.state.data;
      if (data?.status === 'running' || data?.status === 'pending') {
        return 2000;
      }
      return false;
    },
  });
}

export function useStartScan() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ keyword, platforms }: { keyword: string; platforms?: string[] }) =>
      scraperApi.startScan(keyword, platforms),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scans'] });
    },
  });
}

// Auth hooks
export function useLogin() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ email, password }: { email: string; password: string }) =>
      authApi.login(email, password),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ name, email, password }: { name: string; email: string; password: string }) =>
      authApi.register(name, email, password),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
  });
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => authApi.getMe(),
    enabled: authApi.isAuthenticated(),
    retry: false,
  });
}

// History hooks
export function useRecentHistory(params?: { limit?: number; platform?: string; changeType?: string; days?: number }) {
  return useQuery({
    queryKey: ['history', 'recent', params],
    queryFn: () => historyApi.getRecent(params),
  });
}

export function useHistoryStats(days = 7) {
  return useQuery({
    queryKey: ['history', 'stats', days],
    queryFn: () => historyApi.getStats(days),
  });
}

export function useProductHistory(productId: string, limit = 50) {
  return useQuery({
    queryKey: ['history', 'product', productId, limit],
    queryFn: () => historyApi.getProductHistory(productId, limit),
    enabled: !!productId,
  });
}

export function useHistoryTimeline(days = 7) {
  return useQuery({
    queryKey: ['history', 'timeline', days],
    queryFn: () => historyApi.getTimeline(days),
  });
}
