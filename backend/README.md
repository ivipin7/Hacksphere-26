# SentinelAI Watch - Backend

Legal Metrology Compliance Checker API - MERN Stack Backend

## Quick Setup (5 minutes)

### 1. MongoDB Atlas Setup (Free)

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) and create a free account
2. Create a new cluster (M0 Free Tier)
3. Click "Connect" → "Connect your application"
4. Copy the connection string

### 2. Configure Environment

Edit `backend/.env`:

```env
PORT=5000
MONGO_URI=mongodb+srv://YOUR_USERNAME:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/sentinelai?retryWrites=true&w=majority
JWT_SECRET=your_secret_key_here_make_it_long_and_random
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
```

**Replace:**
- `YOUR_USERNAME` - Your MongoDB Atlas username
- `YOUR_PASSWORD` - Your MongoDB Atlas password
- `YOUR_CLUSTER` - Your cluster address (e.g., `cluster0.abc123`)

### 3. Run the Server

```bash
cd backend
npm install  # Already done
npm run dev  # Development mode with auto-reload
```

### 4. Seed Demo Data

```bash
npm run seed
```

This creates:
- 20 demo products with various compliance statuses
- Demo user: `demo@sentinelai.com` / `demo123456`

## API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login & get JWT |
| GET | `/api/auth/me` | Get current user |

### Products
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/products` | List all products (with filters) |
| GET | `/api/products/search?keyword=` | Search products |
| GET | `/api/products/:id` | Get single product |
| POST | `/api/products` | Create product (auth required) |

### Analytics
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/analytics/summary` | Dashboard KPIs |
| GET | `/api/analytics/distribution` | Compliance pie chart data |
| GET | `/api/analytics/violations/top` | Top violated fields |
| GET | `/api/analytics/platforms` | Platform-wise stats |

### OCR
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ocr/extract-url` | Extract text from image URL |
| POST | `/api/ocr/analyze` | OCR + Compliance check |

### Scraper (Integrate your code here)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/scraper/scan` | Start new scan job |
| POST | `/api/scraper/product` | Add scraped product |
| GET | `/api/scraper/scan/:id` | Get scan status |

## Integrating Your Web Scraper

Your scraper should call these endpoints:

```javascript
// 1. Start a scan job
const response = await fetch('http://localhost:5000/api/scraper/scan', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    keyword: 'chocolate',
    platforms: ['Amazon', 'Flipkart']
  })
});
const { scanId } = await response.json();

// 2. For each product scraped, add it:
await fetch('http://localhost:5000/api/scraper/product', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    scanId,
    name: 'Product Name',
    imageUrl: 'https://...', // OCR will be run automatically
    platform: 'Amazon',
    platformUrl: 'https://amazon.in/...',
    price: '₹299',
    // Optional: if your scraper extracts these, include them:
    mrp: '₹350',
    netQuantity: '100g',
    manufacturer: 'Company Name',
    countryOfOrigin: 'India'
  })
});

// 3. Complete the scan
await fetch(`http://localhost:5000/api/scraper/scan/${scanId}/complete`, {
  method: 'PUT',
  headers: { 'Authorization': `Bearer ${token}` }
});
```

## Compliance Rule Engine

The system automatically validates:

| Field | Weight | Rule |
|-------|--------|------|
| MRP | 25pts | Must be present, format: ₹XX or Rs. XX |
| Net Quantity | 20pts | Must include unit (g, kg, ml, L, pcs) |
| Manufacturer | 15pts | Required |
| Country of Origin | 15pts | Required |
| Date of Manufacture | 10pts | Valid date format |
| Customer Care | 5pts | Recommended |
| FSSAI License | 5pts | Required for food products (13-14 digits) |

**Scoring:**
- 80-100: ✅ Compliant
- 60-79: ⚠️ Warning
- 0-59: ❌ Non-Compliant

## Folder Structure

```
backend/
├── config/
│   └── db.js              # MongoDB connection
├── middleware/
│   └── auth.js            # JWT authentication
├── models/
│   ├── User.js            # User model
│   ├── Product.js         # Product model
│   └── Scan.js            # Scan job model
├── routes/
│   ├── auth.js            # Auth endpoints
│   ├── products.js        # Product CRUD
│   ├── analytics.js       # Analytics/dashboards
│   ├── ocr.js             # OCR processing
│   └── scraper.js         # Scraper integration
├── services/
│   ├── complianceEngine.js # Rule engine
│   └── ocr.js             # Tesseract.js OCR
├── scripts/
│   └── seed.js            # Demo data seeder
├── server.js              # Entry point
└── .env                   # Environment config
```

## Deployment

### Railway/Render (Recommended)

1. Push to GitHub
2. Connect to Railway/Render
3. Set environment variables
4. Deploy

### Environment Variables for Production

```env
PORT=5000
MONGO_URI=your_mongodb_atlas_uri
JWT_SECRET=long_random_string
NODE_ENV=production
FRONTEND_URL=https://your-vercel-app.vercel.app
```
