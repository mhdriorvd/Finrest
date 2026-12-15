export interface DefaultSubcategorySeed {
  name: string;
  icon: string;
  isFavorite?: 0 | 1;
  legacyNames?: readonly string[];
}

export interface DefaultCategorySeed {
  name: string;
  type: "income" | "expense";
  groupName: string;
  icon: string;
  isEssential: 0 | 1;
  color: string;
  isFavorite?: 0 | 1;
  legacyNames?: readonly string[];
  children?: readonly DefaultSubcategorySeed[];
}

export const EXPENSE_GROUP_ORDER = [
  "DAILY NEEDS",
  "HOUSEHOLD NEEDS",
  "PERSONAL NEEDS",
  "FINANCE",
  "SERVICES",
  "OTHERS",
] as const;

export const INCOME_GROUP_ORDER = [
  "PRIMARY INCOME",
  "INVESTMENT & TRADING",
  "OTHER INCOME",
] as const;

export const DEFAULT_USER_CATEGORIES: readonly DefaultCategorySeed[] = [
  // =========================================================================
  // EXPENSE CATEGORIES (Exact 2-level hierarchy & icons from ICON1 reference)
  // =========================================================================
  {
    name: "Food & Beverage",
    type: "expense",
    groupName: "DAILY NEEDS",
    icon: "🍜",
    isEssential: 1,
    color: "#D97706",
    isFavorite: 1,
    legacyNames: ["Jajan & Kafe"],
    children: [
      { name: "Restaurant", icon: "🧑‍🍳" },
      { name: "Food delivery", icon: "🛵" },
      { name: "Coffee Shop", icon: "☕", isFavorite: 1 },
      { name: "Fast Food", icon: "🍔" },
      { name: "Alcoholic Beverages", icon: "🥂" },
      { name: "Bakery & Cake Shop", icon: "🍞" },
    ],
  },
  {
    name: "Transportation",
    type: "expense",
    groupName: "DAILY NEEDS",
    icon: "🚌",
    isEssential: 1,
    color: "#0077B6",
    legacyNames: ["Transportasi"],
    children: [
      { name: "Online Ride", icon: "🚕", isFavorite: 1 },
      { name: "Public Transportation", icon: "🚋" },
      { name: "Parking Fee", icon: "🅿️" },
      { name: "Fuel", icon: "⛽" },
      { name: "Vehicle Maintenance", icon: "🧰" },
      { name: "Toll Fee", icon: "🛣️" },
    ],
  },

  {
    name: "Household Needs",
    type: "expense",
    groupName: "HOUSEHOLD NEEDS",
    icon: "🏠",
    isEssential: 1,
    color: "#4338CA",
    children: [
      {
        name: "Monthly Groceries",
        icon: "🛒",
        isFavorite: 1,
        legacyNames: ["Makanan Pokok & Belanja Dapur"],
      },
      { name: "Bathroom Supplies", icon: "🚽" },
      { name: "Kitchen Supplies", icon: "🍽️" },
      { name: "Home Services", icon: "⚒️" },
      { name: "Home Furnishings", icon: "🛋️" },
    ],
  },
  {
    name: "Bills & Utilities",
    type: "expense",
    groupName: "HOUSEHOLD NEEDS",
    icon: "🧾",
    isEssential: 1,
    color: "#4338CA",
    legacyNames: ["Listrik, Air & Internet"],
    children: [
      { name: "Phone, Mobile & Internet", icon: "📱" },
      { name: "Electricity", icon: "💡" },
      { name: "Water", icon: "💧" },
      { name: "Rent", icon: "🚪", legacyNames: ["Tempat Tinggal / Kos / KPR"] },
    ],
  },
  {
    name: "Pets",
    type: "expense",
    groupName: "HOUSEHOLD NEEDS",
    icon: "🐈",
    isEssential: 0,
    color: "#D97706",
    children: [
      { name: "Pet Food Supply", icon: "🥣" },
      { name: "Pet Care", icon: "🧴" },
      { name: "Veterinarian", icon: "🐾" },
    ],
  },
  {
    name: "Family",
    type: "expense",
    groupName: "HOUSEHOLD NEEDS",
    icon: "👨‍👩‍👧",
    isEssential: 1,
    color: "#4338CA",
    children: [
      { name: "Parents", icon: "👫" },
      { name: "Spouse", icon: "💑" },
      { name: "Children", icon: "👶" },
      { name: "Siblings & Friends", icon: "👥" },
    ],
  },

  {
    name: "Shopping",
    type: "expense",
    groupName: "PERSONAL NEEDS",
    icon: "🛍️",
    isEssential: 0,
    color: "#E11D48",
    isFavorite: 1,
    legacyNames: ["Belanja Pribadi"],
    children: [
      { name: "Clothing", icon: "👕" },
      { name: "Electronics", icon: "💻" },
      { name: "Accessories", icon: "⌚" },
      { name: "Skincare", icon: "🧴" },
      { name: "E-Cigarettes & Vape", icon: "🚬" },
    ],
  },
  {
    name: "Health & Sports",
    type: "expense",
    groupName: "PERSONAL NEEDS",
    icon: "🏃",
    isEssential: 1,
    color: "#BE123C",
    legacyNames: ["Kesehatan"],
    children: [
      { name: "Doctor", icon: "🩺" },
      { name: "Pharmacy", icon: "💊" },
      { name: "Insurance", icon: "❤️‍🩹" },
      { name: "Sports", icon: "🏀" },
      { name: "Salon", icon: "✂️" },
    ],
  },
  {
    name: "Donations & Gifts",
    type: "expense",
    groupName: "PERSONAL NEEDS",
    icon: "🤲",
    isEssential: 0,
    color: "#0077B6",
    legacyNames: ["Donasi & Sosial"],
    children: [
      { name: "Donation", icon: "✉️" },
      { name: "Gift", icon: "🎁" },
    ],
  },
  {
    name: "Travel",
    type: "expense",
    groupName: "PERSONAL NEEDS",
    icon: "✈️",
    isEssential: 0,
    color: "#0096C7",
    children: [
      { name: "Tickets", icon: "🎟️" },
      { name: "Accommodation", icon: "🛏️" },
      { name: "Vehicle Rental", icon: "🚗" },
    ],
  },
  {
    name: "Entertainment",
    type: "expense",
    groupName: "PERSONAL NEEDS",
    icon: "🍿",
    isEssential: 0,
    color: "#6366F1",
    legacyNames: ["Hiburan"],
    children: [
      {
        name: "Subscription (Netflix, Disney, Vidio)",
        icon: "🎞️",
        legacyNames: ["Langganan Digital"],
      },
      { name: "Movie Tickets", icon: "📽️" },
      { name: "Game Vouchers", icon: "🎮" },
    ],
  },
  {
    name: "Education",
    type: "expense",
    groupName: "PERSONAL NEEDS",
    icon: "📚",
    isEssential: 1,
    color: "#4338CA",
    legacyNames: ["Pendidikan & Keluarga"],
    children: [
      { name: "Books", icon: "📖" },
      { name: "Online Course", icon: "👨‍🏫" },
      { name: "Online Webinar", icon: "📺" },
    ],
  },

  {
    name: "Loans",
    type: "expense",
    groupName: "FINANCE",
    icon: "🏦",
    isEssential: 1,
    color: "#BE123C",
    legacyNames: ["Cicilan Hutang"],
    children: [
      { name: "Credit Card", icon: "💳" },
      { name: "Online Loan", icon: "🌐" },
      { name: "Vehicle Installment", icon: "🛻" },
      { name: "Home Installment", icon: "🏘️" },
    ],
  },
  {
    name: "Investment",
    type: "expense",
    groupName: "FINANCE",
    icon: "🌱",
    isEssential: 0,
    color: "#023E8A",
    children: [
      { name: "Gold", icon: "🪙" },
      { name: "Mutual Fund", icon: "💰" },
      { name: "Stocks", icon: "📈" },
      { name: "Crypto", icon: "🪙" },
    ],
  },
  {
    name: "Business",
    type: "expense",
    groupName: "FINANCE",
    icon: "💼",
    isEssential: 0,
    color: "#0077B6",
    children: [
      { name: "Marketing", icon: "🖼️" },
      { name: "Goods Delivery", icon: "🚚" },
      { name: "Product Supply", icon: "📦" },
    ],
  },
  {
    name: "Other Financial Expenses",
    type: "expense",
    groupName: "FINANCE",
    icon: "🗂️",
    isEssential: 0,
    color: "#475569",
    children: [
      { name: "Admin Fees", icon: "💸", legacyNames: ["Biaya Admin Bank"] },
      { name: "Cash Withdrawal", icon: "💵" },
      { name: "E-Wallet Top Up", icon: "👛" },
      { name: "Tax Payment", icon: "🏛️" },
      { name: "Emergency Fund", icon: "🚨" },
    ],
  },

  {
    name: "Other Services",
    type: "expense",
    groupName: "SERVICES",
    icon: "⚙️",
    isEssential: 0,
    color: "#475569",
    children: [
      { name: "Electronics Repair", icon: "🔌" },
      { name: "Printing", icon: "🖨️" },
      { name: "Other Subscriptions", icon: "📬" },
      { name: "Logistics", icon: "🚚" },
    ],
  },

  {
    name: "Others",
    type: "expense",
    groupName: "OTHERS",
    icon: "🏷️",
    isEssential: 0,
    color: "#64748B",
    legacyNames: ["Pengeluaran Lainnya"],
  },

  // =========================================================================
  // INCOME CATEGORIES (3 clean groups matching the same system)
  // =========================================================================
  {
    name: "Salary",
    type: "income",
    groupName: "PRIMARY INCOME",
    icon: "💼",
    isEssential: 0,
    color: "#023E8A",
    isFavorite: 1,
    legacyNames: ["Gaji"],
  },
  {
    name: "Freelance",
    type: "income",
    groupName: "PRIMARY INCOME",
    icon: "💻",
    isEssential: 0,
    color: "#0077B6",
    isFavorite: 1,
    legacyNames: ["Bisnis / Freelance"],
  },
  {
    name: "Bonus",
    type: "income",
    groupName: "PRIMARY INCOME",
    icon: "🎁",
    isEssential: 0,
    color: "#0096C7",
    isFavorite: 1,
    legacyNames: ["Bonus & THR"],
  },
  {
    name: "Investments",
    type: "income",
    groupName: "INVESTMENT & TRADING",
    icon: "📈",
    isEssential: 0,
    color: "#0077B6",
    legacyNames: ["Hasil Investasi"],
  },
  {
    name: "Trading",
    type: "income",
    groupName: "INVESTMENT & TRADING",
    icon: "📊",
    isEssential: 0,
    color: "#0284C7",
    legacyNames: ["Trading", "Pemasukan Lainnya"],
  },
  {
    name: "Rental",
    type: "income",
    groupName: "INVESTMENT & TRADING",
    icon: "🏠",
    isEssential: 0,
    color: "#4338CA",
    legacyNames: ["Sewa & Properti"],
  },
  {
    name: "Refunds",
    type: "income",
    groupName: "OTHER INCOME",
    icon: "💸",
    isEssential: 0,
    color: "#0E7490",
    legacyNames: ["Refund & Cashback"],
  },
  {
    name: "Commission",
    type: "income",
    groupName: "OTHER INCOME",
    icon: "🤝",
    isEssential: 0,
    color: "#4338CA",
    legacyNames: ["Komisi & Afiliasi"],
  },
  {
    name: "Allowance",
    type: "income",
    groupName: "OTHER INCOME",
    icon: "💰",
    isEssential: 0,
    color: "#0077B6",
    legacyNames: ["Uang Saku"],
  },
  {
    name: "Gifts",
    type: "income",
    groupName: "OTHER INCOME",
    icon: "🎀",
    isEssential: 0,
    color: "#E11D48",
    legacyNames: ["Hadiah & Pemberian"],
  },
];
