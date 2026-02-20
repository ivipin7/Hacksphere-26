/**
 * Seed script to populate database with demo data
 * Run with: npm run seed
 */

const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

// Load env vars
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const Product = require('../models/Product');
const User = require('../models/User');
const Scan = require('../models/Scan');

// Demo products data (converted from frontend mockProducts.ts)
const demoProducts = [
  {
    name: "KitKat 4 Finger Chocolate Bar",
    image: "https://images.unsplash.com/photo-1575377427642-087cf684f29d?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹40",
    complianceScore: 95,
    status: "compliant",
    mrp: "₹45",
    netQuantity: "37.3g",
    manufacturer: "Nestlé India Ltd.",
    countryOfOrigin: "India",
    dateOfManufacture: "Oct 2025",
    violations: [],
  },
  {
    name: "KitKat Chunky Peanut Butter",
    image: "https://images.unsplash.com/photo-1621939514649-280e2ee25f60?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹60",
    complianceScore: 42,
    status: "non-compliant",
    mrp: "₹65",
    netQuantity: "",
    manufacturer: "",
    countryOfOrigin: "",
    dateOfManufacture: "",
    violations: [
      { field: "Net Quantity", description: "Net quantity not declared", severity: "critical" },
      { field: "Manufacturer Details", description: "Manufacturer details missing", severity: "critical" },
      { field: "Country of Origin", description: "Country of origin absent", severity: "critical" },
      { field: "Date of Manufacture", description: "Date of manufacture missing", severity: "warning" }
    ],
  },
  {
    name: "KitKat Dark Chocolate 45g",
    image: "https://images.unsplash.com/photo-1606312619070-d48b4c652a52?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹50",
    complianceScore: 78,
    status: "warning",
    mrp: "₹55",
    netQuantity: "45g",
    manufacturer: "Nestlé India Ltd.",
    countryOfOrigin: "India",
    dateOfManufacture: "",
    violations: [
      { field: "Date of Manufacture", description: "Date of manufacture not displayed", severity: "warning" }
    ],
  },
  {
    name: "KitKat Mini Pack of 12",
    image: "https://images.unsplash.com/photo-1582058091505-f87a2e55a40f?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹180",
    complianceScore: 88,
    status: "compliant",
    mrp: "₹199",
    netQuantity: "204g",
    manufacturer: "Nestlé India Ltd.",
    countryOfOrigin: "India",
    dateOfManufacture: "Sep 2025",
    violations: [],
  },
  {
    name: "KitKat White Chocolate Bar",
    image: "https://images.unsplash.com/photo-1587132137056-bfbf0166836e?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹55",
    complianceScore: 35,
    status: "non-compliant",
    mrp: "",
    netQuantity: "",
    manufacturer: "",
    countryOfOrigin: "",
    dateOfManufacture: "",
    violations: [
      { field: "MRP (Maximum Retail Price)", description: "MRP not listed", severity: "critical" },
      { field: "Net Quantity", description: "Net quantity missing", severity: "critical" },
      { field: "Manufacturer Details", description: "Manufacturer not identified", severity: "critical" },
      { field: "Country of Origin", description: "Country of origin absent", severity: "critical" },
      { field: "Date of Manufacture", description: "Expiry date not visible", severity: "warning" }
    ],
  },
  {
    name: "KitKat Caramel Crisp 50g",
    image: "https://images.unsplash.com/photo-1548907040-4baa42d10919?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹70",
    complianceScore: 92,
    status: "compliant",
    mrp: "₹75",
    netQuantity: "50g",
    manufacturer: "Nestlé India Ltd.",
    countryOfOrigin: "India",
    dateOfManufacture: "Nov 2025",
    violations: [],
  },
  {
    name: "KitKat Matcha Green Tea",
    image: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹120",
    complianceScore: 55,
    status: "non-compliant",
    mrp: "₹130",
    netQuantity: "35g",
    manufacturer: "",
    countryOfOrigin: "Japan",
    dateOfManufacture: "",
    violations: [
      { field: "Manufacturer Details", description: "Manufacturer not declared", severity: "critical" },
      { field: "Date of Manufacture", description: "Date of manufacture missing", severity: "warning" },
      { field: "FSSAI License Number", description: "FSSAI license number absent", severity: "warning" }
    ],
  },
  {
    name: "KitKat Ruby Chocolate 41.5g",
    image: "https://images.unsplash.com/photo-1599599810694-b5b37304c041?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹90",
    complianceScore: 72,
    status: "warning",
    mrp: "₹95",
    netQuantity: "41.5g",
    manufacturer: "Nestlé India Ltd.",
    countryOfOrigin: "",
    dateOfManufacture: "Aug 2025",
    violations: [
      { field: "Country of Origin", description: "Country of origin not declared", severity: "warning" }
    ],
  },
  {
    name: "KitKat Dessert Delight Truffle",
    image: "https://images.unsplash.com/photo-1511381939415-e44015466834?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹150",
    complianceScore: 98,
    status: "compliant",
    mrp: "₹160",
    netQuantity: "50g",
    manufacturer: "Nestlé India Ltd.",
    countryOfOrigin: "India",
    dateOfManufacture: "Dec 2025",
    violations: [],
  },
  {
    name: "KitKat Senses Hazelnut",
    image: "https://images.unsplash.com/photo-1481391319762-47dff72954d9?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹200",
    complianceScore: 30,
    status: "non-compliant",
    mrp: "",
    netQuantity: "",
    manufacturer: "",
    countryOfOrigin: "",
    dateOfManufacture: "",
    violations: [
      { field: "MRP (Maximum Retail Price)", description: "MRP not listed", severity: "critical" },
      { field: "Net Quantity", description: "Net quantity missing", severity: "critical" },
      { field: "Manufacturer Details", description: "Manufacturer absent", severity: "critical" },
      { field: "Country of Origin", description: "Country of origin missing", severity: "critical" },
      { field: "Date of Manufacture", description: "Date of manufacture missing", severity: "warning" }
    ],
  },
  {
    name: "KitKat Milk Chocolate 2 Finger",
    image: "https://images.unsplash.com/photo-1614088685112-0a760b71a3c8?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹20",
    complianceScore: 85,
    status: "compliant",
    mrp: "₹25",
    netQuantity: "18g",
    manufacturer: "Nestlé India Ltd.",
    countryOfOrigin: "India",
    dateOfManufacture: "Oct 2025",
    violations: [],
  },
  {
    name: "KitKat Crunchy Cookie Cream",
    image: "https://images.unsplash.com/photo-1621236378699-8c4a0a0a93f8?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹65",
    complianceScore: 62,
    status: "warning",
    mrp: "₹70",
    netQuantity: "43g",
    manufacturer: "Nestlé India Ltd.",
    countryOfOrigin: "India",
    dateOfManufacture: "",
    violations: [
      { field: "Date of Manufacture", description: "Date of manufacture not declared", severity: "warning" },
      { field: "Date of Manufacture", description: "Best before date unclear", severity: "info" }
    ],
  },
  // Additional products for more data
  {
    name: "Dairy Milk Silk Oreo",
    image: "https://images.unsplash.com/photo-1623660053975-cf75a8be0908?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹85",
    complianceScore: 90,
    status: "compliant",
    mrp: "₹90",
    netQuantity: "60g",
    manufacturer: "Mondelez India Foods Pvt Ltd",
    countryOfOrigin: "India",
    dateOfManufacture: "Oct 2025",
    violations: [],
  },
  {
    name: "5 Star 3D Chocolate Bar",
    image: "https://images.unsplash.com/photo-1606312619070-d48b4c652a52?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹30",
    complianceScore: 48,
    status: "non-compliant",
    mrp: "₹35",
    netQuantity: "",
    manufacturer: "Cadbury India Ltd",
    countryOfOrigin: "",
    dateOfManufacture: "",
    violations: [
      { field: "Net Quantity", description: "Net quantity not displayed", severity: "critical" },
      { field: "Country of Origin", description: "Country of origin missing", severity: "critical" },
      { field: "Date of Manufacture", description: "Manufacturing date absent", severity: "warning" }
    ],
  },
  {
    name: "Ferrero Rocher T16",
    image: "https://images.unsplash.com/photo-1548907040-4baa42d10919?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹550",
    complianceScore: 100,
    status: "compliant",
    mrp: "₹599",
    netQuantity: "200g",
    manufacturer: "Ferrero India Pvt Ltd",
    countryOfOrigin: "Italy",
    dateOfManufacture: "Sep 2025",
    fssaiLicense: "10015092000123",
    violations: [],
  },
  {
    name: "Snickers Peanut Bar",
    image: "https://images.unsplash.com/photo-1534119428213-bd2626145164?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹45",
    complianceScore: 75,
    status: "warning",
    mrp: "₹50",
    netQuantity: "45g",
    manufacturer: "Mars International India",
    countryOfOrigin: "",
    dateOfManufacture: "Nov 2025",
    violations: [
      { field: "Country of Origin", description: "Country of origin not declared", severity: "warning" }
    ],
  },
  {
    name: "Britannia Good Day Butter Cookies",
    image: "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹30",
    complianceScore: 95,
    status: "compliant",
    mrp: "₹35",
    netQuantity: "75g",
    manufacturer: "Britannia Industries Ltd",
    countryOfOrigin: "India",
    dateOfManufacture: "Oct 2025",
    fssaiLicense: "10012011000456",
    violations: [],
  },
  {
    name: "Parle-G Gold Biscuits",
    image: "https://images.unsplash.com/photo-1599599810694-b5b37304c041?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹25",
    complianceScore: 88,
    status: "compliant",
    mrp: "₹25",
    netQuantity: "100g",
    manufacturer: "Parle Products Pvt Ltd",
    countryOfOrigin: "India",
    dateOfManufacture: "Dec 2025",
    violations: [],
  },
  {
    name: "Imported Swiss Chocolate",
    image: "https://images.unsplash.com/photo-1481391319762-47dff72954d9?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹350",
    complianceScore: 25,
    status: "non-compliant",
    mrp: "",
    netQuantity: "",
    manufacturer: "",
    countryOfOrigin: "Switzerland",
    dateOfManufacture: "",
    violations: [
      { field: "MRP (Maximum Retail Price)", description: "MRP not declared in INR", severity: "critical" },
      { field: "Net Quantity", description: "Net quantity missing", severity: "critical" },
      { field: "Manufacturer Details", description: "Importer details not mentioned", severity: "critical" },
      { field: "Date of Manufacture", description: "Date of import/manufacture missing", severity: "warning" },
      { field: "FSSAI License Number", description: "FSSAI license not displayed", severity: "critical" }
    ],
  },
  {
    name: "Haldiram's Namkeen Mix",
    image: "https://images.unsplash.com/photo-1614088685112-0a760b71a3c8?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹45",
    complianceScore: 92,
    status: "compliant",
    mrp: "₹50",
    netQuantity: "150g",
    manufacturer: "Haldiram Foods International",
    countryOfOrigin: "India",
    dateOfManufacture: "Nov 2025",
    fssaiLicense: "10016021000789",
    violations: [],
  },
  // Dairy products
  {
    name: "Amul Butter 500g",
    image: "https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹280",
    complianceScore: 98,
    status: "compliant",
    mrp: "₹290",
    netQuantity: "500g",
    manufacturer: "Gujarat Cooperative Milk Marketing Federation",
    countryOfOrigin: "India",
    dateOfManufacture: "Jan 2026",
    fssaiLicense: "10012013000111",
    violations: [],
  },
  {
    name: "Mother Dairy Toned Milk 1L",
    image: "https://images.unsplash.com/photo-1563636619-e9143da7973b?w=300&h=300&fit=crop",
    platform: "Zepto",
    price: "₹60",
    complianceScore: 95,
    status: "compliant",
    mrp: "₹62",
    netQuantity: "1 Litre",
    manufacturer: "Mother Dairy Fruit & Vegetable Pvt Ltd",
    countryOfOrigin: "India",
    dateOfManufacture: "Feb 2026",
    fssaiLicense: "10014211000222",
    violations: [],
  },
  {
    name: "Amul Fresh Paneer 200g",
    image: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹99",
    complianceScore: 55,
    status: "non-compliant",
    mrp: "₹105",
    netQuantity: "200g",
    manufacturer: "",
    countryOfOrigin: "",
    dateOfManufacture: "",
    violations: [
      { field: "Manufacturer Details", description: "Manufacturer details missing", severity: "critical" },
      { field: "Country of Origin", description: "Country of origin not declared", severity: "critical" },
      { field: "Date of Manufacture", description: "Date of manufacture missing", severity: "warning" }
    ],
  },
  {
    name: "Nestle A+ Dahi 400g",
    image: "https://images.unsplash.com/photo-1488477181946-6428a0291777?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹55",
    complianceScore: 88,
    status: "compliant",
    mrp: "₹58",
    netQuantity: "400g",
    manufacturer: "Nestlé India Ltd",
    countryOfOrigin: "India",
    dateOfManufacture: "Feb 2026",
    violations: [],
  },
  // Electronics
  {
    name: "Samsung Galaxy M34 5G 128GB",
    image: "https://images.unsplash.com/photo-1610945265064-0e34e5519bbf?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹16,999",
    complianceScore: 92,
    status: "compliant",
    mrp: "₹21,999",
    netQuantity: "1 Unit",
    manufacturer: "Samsung India Electronics Pvt Ltd",
    countryOfOrigin: "Vietnam",
    dateOfManufacture: "Dec 2025",
    violations: [],
  },
  {
    name: "boAt Airdopes 141 TWS Earbuds",
    image: "https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹999",
    complianceScore: 45,
    status: "non-compliant",
    mrp: "₹2,990",
    netQuantity: "",
    manufacturer: "",
    countryOfOrigin: "China",
    dateOfManufacture: "",
    violations: [
      { field: "Net Quantity", description: "Unit count not specified", severity: "critical" },
      { field: "Manufacturer Details", description: "Indian importer details missing", severity: "critical" },
      { field: "Date of Manufacture", description: "Manufacturing date absent", severity: "warning" }
    ],
  },
  {
    name: "Realme Narzo 60 5G Phone",
    image: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=300&h=300&fit=crop",
    platform: "Amazon",
    price: "₹14,499",
    complianceScore: 78,
    status: "warning",
    mrp: "₹17,999",
    netQuantity: "1 Unit",
    manufacturer: "Realme Mobile Telecom Pvt Ltd",
    countryOfOrigin: "",
    dateOfManufacture: "Nov 2025",
    violations: [
      { field: "Country of Origin", description: "Country of origin not declared", severity: "warning" }
    ],
  },
  // Snacks
  {
    name: "Lays Classic Salted Chips 52g",
    image: "https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=300&h=300&fit=crop",
    platform: "Zepto",
    price: "₹20",
    complianceScore: 100,
    status: "compliant",
    mrp: "₹20",
    netQuantity: "52g",
    manufacturer: "PepsiCo India Holdings Pvt Ltd",
    countryOfOrigin: "India",
    dateOfManufacture: "Jan 2026",
    fssaiLicense: "10012017000333",
    violations: [],
  },
  {
    name: "Kurkure Masala Munch 75g",
    image: "https://images.unsplash.com/photo-1613919113640-25732ec5e61f?w=300&h=300&fit=crop",
    platform: "Flipkart",
    price: "₹20",
    complianceScore: 90,
    status: "compliant",
    mrp: "₹20",
    netQuantity: "75g",
    manufacturer: "PepsiCo India Holdings Pvt Ltd",
    countryOfOrigin: "India",
    dateOfManufacture: "Jan 2026",
    violations: [],
  },
];

// Demo user
const demoUser = {
  name: "Demo Auditor",
  email: "demo@sentinelai.com",
  password: "demo123456",
  role: "auditor"
};

// Connect to database
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
};

// Seed function
const seedDatabase = async () => {
  try {
    await connectDB();

    // Clear existing data
    console.log('Clearing existing data...');
    await Product.deleteMany({});
    await Scan.deleteMany({});
    
    // Check if demo user exists
    const existingUser = await User.findOne({ email: demoUser.email });
    if (!existingUser) {
      console.log('Creating demo user...');
      await User.create(demoUser);
      console.log(`Demo user created: ${demoUser.email} / ${demoUser.password}`);
    } else {
      console.log('Demo user already exists');
    }

    // Create a demo scan record
    const demoScan = await Scan.create({
      keyword: "chocolate",
      status: "completed",
      platforms: ["Amazon", "Flipkart"],
      productsFound: demoProducts.length,
      productsProcessed: demoProducts.length,
      startedAt: new Date(Date.now() - 3600000), // 1 hour ago
      completedAt: new Date()
    });

    // Insert products with scan reference
    console.log('Inserting demo products...');
    const productsWithScanId = demoProducts.map((product, index) => ({
      ...product,
      scanId: demoScan._id,
      scannedAt: new Date(Date.now() - (index * 300000)), // Stagger by 5 minutes
      platformUrl: `https://www.${product.platform.toLowerCase()}.in/dp/DEMO${String(index + 1).padStart(10, '0')}`
    }));

    await Product.insertMany(productsWithScanId);

    // Update scan with stats
    const compliantCount = demoProducts.filter(p => p.status === 'compliant').length;
    const nonCompliantCount = demoProducts.filter(p => p.status === 'non-compliant').length;
    const warningCount = demoProducts.filter(p => p.status === 'warning').length;
    const avgScore = Math.round(demoProducts.reduce((sum, p) => sum + p.complianceScore, 0) / demoProducts.length);

    await Scan.findByIdAndUpdate(demoScan._id, {
      compliantCount,
      nonCompliantCount,
      warningCount,
      averageScore: avgScore
    });

    console.log(`
✅ Database seeded successfully!
   - Products: ${demoProducts.length}
   - Compliant: ${compliantCount}
   - Non-compliant: ${nonCompliantCount}
   - Warnings: ${warningCount}
   - Average Score: ${avgScore}%

📧 Demo login credentials:
   Email: ${demoUser.email}
   Password: ${demoUser.password}
    `);

    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

// Run seed
seedDatabase();
