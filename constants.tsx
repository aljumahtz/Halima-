import React from 'react';
import { Product, Category, Language, PaymentProviderInfo, DeliveryZone } from './types';

export const ADMIN_EMAIL = 'aljumahbindaaud@gmail.com';
export const DEFAULT_LIPA_NUMBER = '55829140';
export const DEFAULT_SUPPORT_PHONE = '+255 615 194 859';

export const TANZANIA_DELIVERY_ZONES: DeliveryZone[] = [
  { id: 'dar-kariakoo', label: 'Dar es Salaam — Kariakoo / Posta / Ilala', fee: 5000, eta: 'Same day (1–3 hrs)', courier: 'Boda Express' },
  { id: 'dar-kinondoni', label: 'Dar es Salaam — Kinondoni / Mikocheni / Masaki / Mlimani', fee: 7000, eta: 'Same day (2–4 hrs)', courier: 'Boda Express' },
  { id: 'dar-ubungo', label: 'Dar es Salaam — Ubungo / Kimara / Temeke / Kigamboni', fee: 8000, eta: 'Same day (3–5 hrs)', courier: 'Aljumahtz Dispatch' },
  { id: 'arusha', label: 'Arusha / Moshi (Kilimanjaro)', fee: 15000, eta: 'Next day (24 hrs)', courier: 'Shabiby / DHL TZ' },
  { id: 'dodoma', label: 'Dodoma', fee: 15000, eta: 'Next day (24 hrs)', courier: 'Shabiby Express' },
  { id: 'mwanza', label: 'Mwanza', fee: 18000, eta: '1–2 business days', courier: 'Air / Express Cargo' },
  { id: 'zanzibar', label: 'Zanzibar (Unguja / Pemba)', fee: 20000, eta: '1–2 business days', courier: 'Azam Marine Cargo' },
  { id: 'other-tz', label: 'Mbeya / Morogoro / Tanga / Other Regions', fee: 18000, eta: '1–3 business days', courier: 'EMS / Bus Cargo' }
];

export const PAYMENT_PROVIDERS: PaymentProviderInfo[] = [
  {
    id: 'mpesa',
    label: 'Vodacom M-Pesa',
    shortLabel: 'M-Pesa',
    subtitle: 'USSD Push / Lipa Kwa M-Pesa',
    ussd: '*150*00#',
    category: 'mobile',
    accentClass: 'bg-red-600 text-white',
    badgeText: 'M-PESA',
    prefixes: ['074', '075', '076', '25574', '25575', '25576'],
    placeholder: '0754 123 456'
  },
  {
    id: 'tigopesa',
    label: 'Mixx by Yas (Tigo Pesa)',
    shortLabel: 'Mixx by Yas',
    subtitle: 'USSD Push / Lipa Kwa Simu',
    ussd: '*150*01#',
    category: 'mobile',
    accentClass: 'bg-blue-700 text-white',
    badgeText: 'MIXX',
    prefixes: ['071', '065', '067', '25571', '25565', '25567'],
    placeholder: '0713 123 456'
  },
  {
    id: 'airtelmoney',
    label: 'Airtel Money',
    shortLabel: 'Airtel Money',
    subtitle: 'USSD Push / Airtel Lipa',
    ussd: '*150*60#',
    category: 'mobile',
    accentClass: 'bg-rose-600 text-white',
    badgeText: 'AIRTEL',
    prefixes: ['078', '068', '069', '25578', '25568', '25569'],
    placeholder: '0784 123 456'
  },
  {
    id: 'halopesa',
    label: 'Halopesa (Halotel)',
    shortLabel: 'Halopesa',
    subtitle: 'Instant Halotel Wallet Push',
    ussd: '*150*88#',
    category: 'mobile',
    accentClass: 'bg-orange-500 text-white',
    badgeText: 'HALO',
    prefixes: ['062', '061', '25562', '25561'],
    placeholder: '0621 123 456'
  },
  {
    id: 'azampesa',
    label: 'AzamPesa',
    shortLabel: 'AzamPesa',
    subtitle: 'Azam Wallet & Merchant Pay',
    ussd: '*150*08#',
    category: 'mobile',
    accentClass: 'bg-sky-700 text-white',
    badgeText: 'AZAM',
    placeholder: '0754 123 456'
  },
  {
    id: 'selcompesa',
    label: 'Selcom Pesa / Lipa Namba',
    shortLabel: 'Lipa Namba',
    subtitle: 'Pay from any TZ network or bank',
    ussd: '*150*50#',
    category: 'lipa',
    accentClass: 'bg-emerald-600 text-white',
    badgeText: 'LIPA',
    paybill: DEFAULT_LIPA_NUMBER,
    placeholder: '07XX XXX XXX'
  },
  {
    id: 'bank',
    label: 'CRDB / NMB Bank Transfer',
    shortLabel: 'Bank Transfer',
    subtitle: 'SimBanking / NMB Mkononi / Wakala',
    category: 'bank',
    accentClass: 'bg-teal-700 text-white',
    badgeText: 'BANK',
    placeholder: 'Transfer Ref / Depositor Name'
  },
  {
    id: 'card',
    label: 'Visa / Mastercard',
    shortLabel: 'Visa / Card',
    subtitle: 'Debit, Credit & Local TZ Cards',
    category: 'card',
    accentClass: 'bg-slate-900 text-white',
    badgeText: 'VISA',
    placeholder: '4539 •••• •••• 1234'
  }
];

export const TANZANIA_BANKS = [
  { id: 'CRDB Bank', accountName: 'ALJUMAHTZ MOBILES LTD', accountNumber: '0150482910400', branch: 'Azikiwe / Kariakoo' },
  { id: 'NMB Bank', accountName: 'ALJUMAHTZ MOBILES LTD', accountNumber: '20110084927', branch: 'Msimbazi Kariakoo' },
  { id: 'NBC Bank', accountName: 'ALJUMAHTZ MOBILES LTD', accountNumber: '011103029481', branch: 'Corporate Dar es Salaam' }
];

export const TRANSLATIONS: Record<Language, any> = {
  en: {
    storeSub: "Mobiles Store TZ",
    searchPlaceholder: "Search models, brands, or budget...",
    deliveryNotice: "TZ Delivery",
    joinStore: "Sign In",
    heroTitle: "Premium Mobiles.",
    heroSub: "Best TZ Prices.",
    heroDesc: "Tanzania's trusted mobile marketplace. From Msimbazi St, Kariakoo to every region with M-Pesa, Mixx by Yas, Airtel Money, Halopesa & Visa.",
    categories: "Categories",
    all: "All Products",
    filterRange: "Price Range",
    filterSort: "Sort By",
    filterInStock: "In Stock Only",
    reset: "Reset Filters",
    noProducts: "No products found matching your criteria.",
    addToCart: "Add to Cart",
    trackOrder: "Track Delivery",
    support: "Help & Support",
    checkout: "Secure Checkout",
    payConfirm: "Confirm on Phone",
    paySuccess: "Order Confirmed!",
    footerDesc: "Tanzania's trusted destination for genuine smartphones, tablets, laptops & accessories.",
    backToShop: "Continue Shopping",
    items: "Items",
    total: "Total",
    shipping: "Shipping",
    address: "Delivery Address",
    phone: "Phone Number",
    orderId: "Order ID",
    copy: "Copy",
    status: "Status",
    details: "View Details"
  },
  sw: {
    storeSub: "Duka la Simu TZ",
    searchPlaceholder: "Tafuta simu, brand, au bei...",
    deliveryNotice: "Usafirishaji TZ",
    joinStore: "Ingia",
    heroTitle: "Simu Bora.",
    heroSub: "Bei Nafuu TZ.",
    heroDesc: "Soko la kuaminika Tanzania. Kutoka Msimbazi, Kariakoo hadi mikoa yote. Lipa kwa M-Pesa, Mixx by Yas, Airtel Money, Halopesa na Visa.",
    categories: "Aina za Bidhaa",
    all: "Bidhaa Zote",
    filterRange: "Panga Bei",
    filterSort: "Panga Kwa",
    filterInStock: "Zilizopo Tu",
    reset: "Anza Upya",
    noProducts: "Hakuna bidhaa iliyopatikana kwa sasa.",
    addToCart: "Weka Kikapuni",
    trackOrder: "Fuatilia Mzigo",
    support: "Msaada",
    checkout: "Lipia Sasa",
    payConfirm: "Hakiki Kwenye Simu",
    paySuccess: "Oda Imekamilika!",
    footerDesc: "Sehemu namba moja Tanzania kwa simu halisi, tablets, laptops na vifaa vya teknolojia.",
    backToShop: "Rudi Dukani",
    items: "Bidhaa",
    total: "Jumla",
    shipping: "Usafiri",
    address: "Anwani ya Mzigo",
    phone: "Namba ya Simu",
    orderId: "Namba ya Oda",
    copy: "Nakili",
    status: "Hali ya Oda",
    details: "Angalia Zaidi"
  }
};

export const MOCK_PRODUCTS: Product[] = [
  {
    id: 'PRD-SAM-A55',
    name: 'Samsung Galaxy A55 5G',
    brand: 'Samsung',
    warranty: '12 Months Official TZ Warranty',
    description: 'Built for Dar es Salaam sunshine with a crisp 120Hz Super AMOLED display, 5000mAh all-day battery, and IP67 dust and water resistance.',
    price: 985000,
    category: Category.SMARTPHONES,
    image: 'https://images.unsplash.com/photo-1678911820864-e2c567c655d7?auto=format&fit=crop&q=80&w=800',
    rating: 4.8,
    reviews: 452,
    stock: 14,
    specs: {
      Display: '6.6" FHD+ Super AMOLED 120Hz',
      Processor: 'Exynos 1480',
      RAM: '8GB',
      Storage: '256GB'
    }
  },
  {
    id: 'PRD-INF-N40P',
    name: 'Infinix Note 40 Pro',
    brand: 'Infinix',
    warranty: '12 Months Carlcare TZ Warranty',
    description: '70W All-Round FastCharge 2.0 and wireless MagCharge keep you connected all day. Top value smartphone for students and creators in Tanzania.',
    price: 690000,
    category: Category.SMARTPHONES,
    image: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&q=80&w=800',
    rating: 4.7,
    reviews: 215,
    stock: 22,
    specs: {
      Charging: '70W FastCharge + Wireless',
      Camera: '108MP OIS Main',
      RAM: '8GB (+8GB Extended)',
      Storage: '256GB'
    }
  },
  {
    id: 'PRD-IPH-15PM',
    name: 'iPhone 15 Pro Max (256GB)',
    brand: 'Apple',
    warranty: '12 Months Apple Global Warranty',
    description: 'Natural Titanium design with A17 Pro chip, 5x telephoto zoom, and USB-C. Factory unlocked for Vodacom, Yas, Airtel & Halotel 5G.',
    price: 3450000,
    category: Category.SMARTPHONES,
    image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&q=80&w=800',
    rating: 4.9,
    reviews: 94,
    stock: 6,
    specs: {
      Chip: 'Apple A17 Pro',
      Display: '6.7" Super Retina XDR 120Hz',
      Storage: '256GB',
      SIM: 'Dual eSIM / Physical Unlocked'
    }
  },
  {
    id: 'PRD-TEC-C30P',
    name: 'Tecno Camon 30 Pro 5G',
    brand: 'Tecno',
    warranty: '12 Months Carlcare TZ Warranty',
    description: 'Flagship Sony IMX890 50MP portrait camera with 144Hz AMOLED screen. Loved across Arusha, Mwanza, and Dar for night photography.',
    price: 780000,
    category: Category.SMARTPHONES,
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&q=80&w=800',
    rating: 4.7,
    reviews: 168,
    stock: 18,
    specs: {
      Camera: '50MP Sony IMX890 OIS',
      Display: '6.78" AMOLED 144Hz',
      RAM: '12GB',
      Storage: '256GB'
    }
  },
  {
    id: 'PRD-SAM-S24U',
    name: 'Samsung Galaxy S24 Ultra',
    brand: 'Samsung',
    warranty: '12 Months Official TZ Warranty',
    description: 'Titanium frame, built-in S Pen, and 200MP camera with Galaxy AI translation and live productivity tools.',
    price: 3150000,
    category: Category.SMARTPHONES,
    image: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?auto=format&fit=crop&q=80&w=800',
    rating: 4.9,
    reviews: 129,
    stock: 4,
    specs: {
      Processor: 'Snapdragon 8 Gen 3',
      Camera: '200MP Quad Telephoto',
      RAM: '12GB',
      Storage: '512GB'
    }
  },
  {
    id: 'PRD-IPAD-M4',
    name: 'iPad Pro 11" M4 (256GB)',
    brand: 'Apple',
    warranty: '12 Months Apple Global Warranty',
    description: 'Ultra-thin Tandem OLED display powered by Apple M4 silicon. Ideal for Tanzanian architects, designers, and executives.',
    price: 3250000,
    category: Category.TABLETS,
    image: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&q=80&w=800',
    rating: 5.0,
    reviews: 31,
    stock: 5,
    specs: {
      Chip: 'Apple M4',
      Display: '11" Ultra Retina XDR OLED',
      Storage: '256GB',
      Connectivity: 'Wi-Fi 6E'
    }
  },
  {
    id: 'PRD-MAC-M3',
    name: 'MacBook Air 13" M3',
    brand: 'Apple',
    warranty: '12 Months Apple Global Warranty',
    description: 'Silent fanless laptop with up to 18-hour battery life — dependable power even during long commutes and travel across East Africa.',
    price: 3550000,
    category: Category.LAPTOPS,
    image: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&q=80&w=800',
    rating: 4.9,
    reviews: 57,
    stock: 7,
    specs: {
      Chip: 'Apple M3 8-Core',
      Memory: '16GB Unified',
      Storage: '256GB SSD',
      Battery: 'Up to 18 hours'
    }
  },
  {
    id: 'PRD-ANK-65W',
    name: 'Anker 65W GaN Fast Charger',
    brand: 'Anker',
    warranty: '18 Months Replacement Warranty',
    description: 'Compact 3-port GaN wall charger with UK/TZ Type G plug. Fast-charges laptops, iPhones, and Samsung Galaxy phones simultaneously.',
    price: 115000,
    category: Category.ACCESSORIES,
    image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&q=80&w=800',
    rating: 4.8,
    reviews: 304,
    stock: 40,
    specs: {
      Output: '65W Max (2x USB-C, 1x USB-A)',
      Plug: 'UK / Tanzania 3-Pin (Type G)',
      Protection: 'ActiveShield 2.0 Surge Guard'
    }
  }
];

export const Icons = {
  Cart: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
  ),
  Search: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
  ),
  Bot: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>
  ),
  User: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
  ),
  Truck: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="16" height="13" x="2" y="4" rx="2"/><polyline points="18 8 22 8 22 17"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/></svg>
  ),
  Heart: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
  ),
  HeartFilled: () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
  )
};
