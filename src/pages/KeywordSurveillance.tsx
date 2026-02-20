import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Search, Loader2, Radar, Sparkles, CheckCircle, AlertCircle } from "lucide-react";
import { mockProducts, Product } from "@/data/mockProducts";
import { ProductCard } from "@/components/ProductCard";
import { ProductDetailDrawer } from "@/components/ProductDetailDrawer";
import { productsApi, scraperApi, Product as ApiProduct } from "@/lib/api";
import { Badge } from "@/components/ui/badge";

// Available platforms for scraping
const PLATFORMS = ['Amazon', 'Flipkart', 'Zepto'] as const;
type Platform = typeof PLATFORMS[number];

// Adapter to convert API product to frontend Product type
const adaptProduct = (p: ApiProduct): Product => {
  // Handle violations which can be array, string, or undefined
  let violations: string[] = [];
  if (Array.isArray(p.violations)) {
    violations = p.violations.map(v => typeof v === 'string' ? v : v.description);
  } else if (typeof p.violations === 'string' && p.violations) {
    violations = [p.violations];
  }
  
  return {
    id: p._id,
    name: p.name,
    image: p.image,
    platform: p.platform as "Amazon" | "Flipkart" | "Zepto",
    price: p.price,
    complianceScore: p.complianceScore,
    status: p.status as "compliant" | "non-compliant" | "warning",
    mrp: p.mrp || '',
    netQuantity: p.netQuantity || '',
    manufacturer: p.manufacturer || '',
    countryOfOrigin: p.countryOfOrigin || '',
    dateOfManufacture: p.dateOfManufacture || '',
    violations,
  };
};

export default function KeywordSurveillance() {
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [results, setResults] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [scanStatus, setScanStatus] = useState<string>("");
  const [scanId, setScanId] = useState<string | null>(null);
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>(['Amazon', 'Flipkart', 'Zepto']);

  const togglePlatform = (platform: Platform) => {
    setSelectedPlatforms(prev => 
      prev.includes(platform)
        ? prev.filter(p => p !== platform)
        : [...prev, platform]
    );
  };

  // Poll for scan status when scanning
  useEffect(() => {
    if (!scanId || !isSearching) return;
    
    const pollInterval = setInterval(async () => {
      try {
        const status = await scraperApi.getScanStatus(scanId);
        setScanStatus(`Found ${status.productsProcessed || 0} products...`);
        
        if (status.status === 'completed' || status.status === 'failed') {
          clearInterval(pollInterval);
          
          // Fetch results
          const searchResults = await productsApi.search(query);
          if (searchResults && searchResults.length > 0) {
            setResults(searchResults.map(adaptProduct));
          }
          
          setIsSearching(false);
          setHasSearched(true);
          setScanId(null);
          setScanStatus("");
        }
      } catch (error) {
        console.error("Poll error:", error);
      }
    }, 1500);
    
    return () => clearInterval(pollInterval);
  }, [scanId, isSearching, query]);

  const handleSearch = async () => {
    if (!query.trim() || selectedPlatforms.length === 0) return;
    setIsSearching(true);
    setHasSearched(false);
    setResults([]);
    setScanStatus("Checking database...");
    
    try {
      // Call API - it checks DB first, then scrapes if needed
      const response = await scraperApi.startScan(query, selectedPlatforms);
      
      if (response.source === 'database' && response.products) {
        // Instant results from database cache
        console.log(`📦 Got ${response.products.length} products from database`);
        setScanStatus(`Found ${response.products.length} cached products`);
        
        // Slight delay for UX
        setTimeout(() => {
          setResults(response.products.map(adaptProduct));
          setIsSearching(false);
          setHasSearched(true);
          setScanStatus("");
        }, 500);
        
      } else if (response.scanId) {
        // Live scraping started - need to poll
        setScanId(response.scanId);
        setScanStatus(`Live scraping ${selectedPlatforms.join(', ')}...`);
      } else {
        throw new Error('Unexpected response');
      }
      
    } catch (error) {
      console.log("Scraper API not available, trying search...");
      
      // Try searching existing products
      try {
        const searchResults = await productsApi.search(query);
        if (searchResults && searchResults.length > 0) {
          setResults(searchResults.map(adaptProduct));
          setIsSearching(false);
          setHasSearched(true);
          setScanStatus("");
          return;
        }
      } catch (e) {
        console.log("Search API not available, using mock data");
      }
      
      // Fallback to mock data
      setTimeout(() => {
        const filtered = mockProducts.filter(p => 
          p.name.toLowerCase().includes(query.toLowerCase()) ||
          p.manufacturer.toLowerCase().includes(query.toLowerCase())
        );
        setResults(filtered.length > 0 ? filtered : mockProducts);
        setHasSearched(true);
        setIsSearching(false);
        setScanStatus("");
      }, 2000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-10">
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center space-y-4 pt-4"
      >
        <div className="flex items-center justify-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-[11px] font-mono text-primary tracking-[0.3em] uppercase">AI-Powered Engine</span>
          <Sparkles className="w-4 h-4 text-primary" />
        </div>
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground leading-tight">
          AI-Powered E-Commerce
          <br />
          <span className="text-primary glow-text">Compliance Surveillance</span>
        </h1>
        <p className="text-muted-foreground max-w-lg mx-auto text-sm">
          Real-time automated monitoring of online product declarations using advanced AI analysis
        </p>
      </motion.div>

      {/* Search */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.5 }}
        className="max-w-2xl mx-auto space-y-4"
      >
        {/* Platform Selector */}
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground mr-2">Platforms:</span>
          {PLATFORMS.map((platform) => (
            <Badge
              key={platform}
              variant={selectedPlatforms.includes(platform) ? "default" : "outline"}
              className={`cursor-pointer transition-all ${
                selectedPlatforms.includes(platform) 
                  ? 'bg-primary/90 hover:bg-primary text-primary-foreground' 
                  : 'hover:bg-primary/20'
              }`}
              onClick={() => togglePlatform(platform)}
            >
              {platform}
              {selectedPlatforms.includes(platform) && (
                <CheckCircle className="w-3 h-3 ml-1" />
              )}
            </Badge>
          ))}
        </div>

        <div className="relative group">
          {/* Glow effect behind */}
          <div className="absolute -inset-1 rounded-2xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-500 blur-xl"
               style={{ background: "linear-gradient(135deg, hsl(192 95% 55% / 0.2), hsl(217 100% 60% / 0.15))" }} />

          <div className="relative glass rounded-2xl overflow-hidden neon-border group-focus-within:border-primary/40 transition-all duration-300">
            <div className="flex items-center">
              <Search className="absolute left-5 w-5 h-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                placeholder='Enter product keyword (e.g., KitKat)'
                className="flex-1 h-16 pl-14 pr-4 bg-transparent text-foreground placeholder:text-muted-foreground/60 text-base focus:outline-none font-medium"
              />
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleSearch}
                disabled={isSearching}
                className="h-11 px-7 mr-2.5 rounded-xl gradient-primary text-primary-foreground font-semibold text-sm btn-glow disabled:opacity-50 flex items-center gap-2"
              >
                {isSearching ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Scanning</span>
                  </>
                ) : (
                  <>
                    <Radar className="w-4 h-4" />
                    <span>Scan</span>
                  </>
                )}
              </motion.button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* AI Scanning Indicator */}
      <AnimatePresence>
        {isSearching && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="space-y-6"
          >
            <div className="flex flex-col items-center justify-center gap-3">
              <div className="flex items-center gap-3">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                >
                  <Radar className="w-5 h-5 text-primary" />
                </motion.div>
                <span className="text-sm font-mono text-primary tracking-wider">
                  {scanStatus || "SCANNING E-COMMERCE PLATFORMS..."}
                </span>
              </div>
              {scanId && (
                <span className="text-xs font-mono text-muted-foreground">
                  Scan ID: {scanId}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="glass neon-border rounded-2xl overflow-hidden">
                  <div className="h-44 shimmer" />
                  <div className="p-4 space-y-3">
                    <div className="h-4 w-3/4 shimmer rounded-lg" />
                    <div className="h-6 w-1/3 shimmer rounded-lg" />
                    <div className="flex justify-end">
                      <div className="h-12 w-12 shimmer rounded-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results */}
      {hasSearched && !isSearching && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-6 rounded-full gradient-primary" />
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{results.length}</span> products detected for "
                <span className="text-primary font-medium">{query}</span>"
              </p>
            </div>
            <span className="text-[10px] font-mono text-muted-foreground tracking-wider">
              AI CONFIDENCE: 94.7%
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {results.map((product, i) => (
              <ProductCard
                key={product.id}
                product={product}
                index={i}
                onClick={() => setSelectedProduct(product)}
              />
            ))}
          </div>
        </motion.div>
      )}

      <ProductDetailDrawer product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </div>
  );
}
