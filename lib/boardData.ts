export type TileType =
  | 'GO'
  | 'PROPERTY'
  | 'CHEST'
  | 'TAX'
  | 'RAILROAD'
  | 'CHANCE'
  | 'JAIL'
  | 'UTILITY'
  | 'PARKING'
  | 'GOTOJAIL';

export type ColorGroup =
  | 'Brown'
  | 'LightBlue'
  | 'Pink'
  | 'Orange'
  | 'Red'
  | 'Yellow'
  | 'Green'
  | 'DarkBlue'
  | 'Railroad'
  | 'Utility';

export interface BoardTile {
  id: number;
  name: string;
  short: string;
  nameEn?: string;
  shortEn?: string;
  type: TileType;
  price: number;
  rent?: number[];
  houseCost?: number;
  group?: ColorGroup;
  color: string;
}

export interface Card {
  id: number;
  text: string;
  textEn?: string;
  action: 'MOVE_TO' | 'MOVE_REL' | 'CASH' | 'JAIL' | 'JAIL_CARD' | 'REPAIRS' | 'PAY_ALL' | 'COLLECT_ALL';
  target?: number;
  delta?: number;
  amount?: number;
  house?: number;
  hotel?: number;
}

export type PlayerTokenType =
  | 'sports'
  | 'car'
  | 'suv'
  | 'roadster'
  | 'pickup'
  | 'hyper'
  | 'tophat'
  | 'ship'
  | 'thimble'
  | 'boot'
  | 'crown';

export interface Player {
  id: string;
  name: string;
  color: string;
  token: PlayerTokenType;
  money: number;
  position: number;
  isBot: boolean;
  inJail: boolean;
  jailTurns: number;
  jailCards: number;
  bankrupt: boolean;
}

export interface HouseRules {
  startingCash: number;
  doubleRent: boolean;
  freeParking: boolean;
  auctions: boolean;
  jailRent: boolean;
  goDouble: boolean;
}

export interface LiveAuction {
  tileId: number;
  bid: number;
  leaderId: string | null;
  timeLeft: number;
  resumeDouble: boolean;
}

export interface TradeOffer {
  fromId: string;
  toId: string;
  offerCash: number;
  reqCash: number;
  offerProps: number[];
  reqProps: number[];
}

export interface GameState {
  started: boolean;
  turnNumber: number;
  turnIndex: number;
  turnPhase: 'ROLL' | 'DECISION' | 'ACTION_DONE';
  dice: [number, number];
  doublesStreak: number;
  freeParkingPot: number;
  rules: HouseRules;
  players: Player[];
  propertyOwners: Record<number, string>;
  houses: Record<number, number>;
  mortgaged: Record<number, boolean>;
  auction: LiveAuction | null;
  pendingTrade: TradeOffer | null;
}

export const BOARD_TILES: BoardTile[] = [
  { id: 0,  name: "যাত্রা শুরু (GO)",      short: "যাত্রা শুরু",    nameEn: "GO (Start)",                shortEn: "GO",            type: "GO",       price: 0,   color: "#dc2626" },
  { id: 1,  name: "নয়া বাজার (ঢাকা)",      short: "নয়া বাজার",      nameEn: "Naya Bazar (Dhaka)",        shortEn: "Naya Bazar",    type: "PROPERTY", price: 60,  rent: [2, 10, 30, 90, 160, 250],    houseCost: 50,  group: "Brown",     color: "#7c4726" },
  { id: 2,  name: "ভাগ্য পরীক্ষা",          short: "ভাগ্য পরীক্ষা",   nameEn: "Community Chest",           shortEn: "Chest",         type: "CHEST",    price: 0,   color: "#db2777" },
  { id: 3,  name: "মীরা বাজার (সিলেট)",    short: "মীরা বাজার",     nameEn: "Meera Bazar (Sylhet)",      shortEn: "Meera Bazar",   type: "PROPERTY", price: 60,  rent: [4, 20, 60, 180, 320, 450],   houseCost: 50,  group: "Brown",     color: "#7c4726" },
  { id: 4,  name: "আয়কর (Income Tax)",     short: "আয়কর",          nameEn: "Income Tax",                shortEn: "Income Tax",    type: "TAX",      price: 200, color: "#334155" },
  { id: 5,  name: "সিলেট স্টেশন",           short: "সিলেট স্টেশন",    nameEn: "Sylhet Railway Station",    shortEn: "Sylhet Stn",    type: "RAILROAD", price: 200, rent: [25, 50, 100, 200],           group: "Railroad",  color: "#1e293b" },
  { id: 6,  name: "আম্বরখানা (সিলেট)",      short: "আম্বরখানা",       nameEn: "Ambarkhana (Sylhet)",       shortEn: "Ambarkhana",    type: "PROPERTY", price: 100, rent: [6, 30, 90, 270, 400, 550],   houseCost: 50,  group: "LightBlue", color: "#38bdf8" },
  { id: 7,  name: "সুযোগ গ্রহণ",            short: "সুযোগ গ্রহণ",     nameEn: "Chance",                    shortEn: "Chance",        type: "CHANCE",   price: 0,   color: "#15803d" },
  { id: 8,  name: "জিন্দাবাজার (সিলেট)",    short: "জিন্দাবাজার",     nameEn: "Zindabazar (Sylhet)",       shortEn: "Zindabazar",    type: "PROPERTY", price: 100, rent: [6, 30, 90, 270, 400, 550],   houseCost: 50,  group: "LightBlue", color: "#38bdf8" },
  { id: 9,  name: "আন্দরকিল্লা (চট্টগ্রাম)", short: "আন্দরকিল্লা",    nameEn: "Anderkilla (Chittagong)",   shortEn: "Anderkilla",    type: "PROPERTY", price: 120, rent: [8, 40, 100, 300, 450, 600],  houseCost: 50,  group: "LightBlue", color: "#38bdf8" },
  { id: 10, name: "জেলের ভিতরে / পরিদর্শন", short: "জেলখানা",        nameEn: "In Jail / Just Visiting",   shortEn: "Jail",          type: "JAIL",     price: 0,   color: "#ea580c" },
  { id: 11, name: "ফার্মগেট (ঢাকা)",        short: "ফার্মগেট",        nameEn: "Farmgate (Dhaka)",          shortEn: "Farmgate",      type: "PROPERTY", price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, group: "Pink",      color: "#d946ef" },
  { id: 12, name: "ডেসকো বিদ্যুৎ অফিস",     short: "বিদ্যুৎ অফিস",    nameEn: "DESCO Electric Power",      shortEn: "Electric Co.",  type: "UTILITY",  price: 150, group: "Utility",                     color: "#eab308" },
  { id: 13, name: "মিরপুর (ঢাকা)",          short: "মিরপুর",         nameEn: "Mirpur (Dhaka)",            shortEn: "Mirpur",        type: "PROPERTY", price: 140, rent: [10, 50, 150, 450, 625, 750], houseCost: 100, group: "Pink",      color: "#d946ef" },
  { id: 14, name: "উত্তরা (ঢাকা)",          short: "উত্তরা",         nameEn: "Uttara (Dhaka)",            shortEn: "Uttara",        type: "PROPERTY", price: 160, rent: [12, 60, 180, 500, 700, 900], houseCost: 100, group: "Pink",      color: "#d946ef" },
  { id: 15, name: "খুলনা স্টেশন",           short: "খুলনা স্টেশন",    nameEn: "Khulna Railway Station",    shortEn: "Khulna Stn",    type: "RAILROAD", price: 200, rent: [25, 50, 100, 200],           group: "Railroad",  color: "#1e293b" },
  { id: 16, name: "ধানমন্ডি (ঢাকা)",        short: "ধানমন্ডি",        nameEn: "Dhanmondi (Dhaka)",         shortEn: "Dhanmondi",     type: "PROPERTY", price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, group: "Orange",    color: "#f97316" },
  { id: 17, name: "ভাগ্য পরীক্ষা",          short: "ভাগ্য পরীক্ষা",   nameEn: "Community Chest",           shortEn: "Chest",         type: "CHEST",    price: 0,   color: "#db2777" },
  { id: 18, name: "মোহাম্মদপুর (ঢাকা)",      short: "মোহাম্মদপুর",     nameEn: "Mohammadpur (Dhaka)",       shortEn: "Mohammadpur",   type: "PROPERTY", price: 180, rent: [14, 70, 200, 550, 750, 950], houseCost: 100, group: "Orange",    color: "#f97316" },
  { id: 19, name: "বসুন্ধরা আবাসিক",        short: "বসুন্ধরা",        nameEn: "Bashundhara R/A",           shortEn: "Bashundhara",   type: "PROPERTY", price: 200, rent: [16, 80, 220, 600, 800, 1000],houseCost: 100, group: "Orange",    color: "#f97316" },
  { id: 20, name: "বিশ্রামাগার",            short: "বিশ্রামাগার",     nameEn: "Free Parking",              shortEn: "Free Parking",  type: "PARKING",  price: 0,   color: "#dc2626" },
  { id: 21, name: "রাজশাহী শহর",            short: "রাজশাহী",        nameEn: "Rajshahi City",             shortEn: "Rajshahi",      type: "PROPERTY", price: 220, rent: [18, 90, 250, 700, 875, 1050],houseCost: 150, group: "Red",       color: "#dc2626" },
  { id: 22, name: "সুযোগ গ্রহণ",            short: "সুযোগ গ্রহণ",     nameEn: "Chance",                    shortEn: "Chance",        type: "CHANCE",   price: 0,   color: "#15803d" },
  { id: 23, name: "বরিশাল শহর",             short: "বরিশাল",         nameEn: "Barishal City",            shortEn: "Barishal",      type: "PROPERTY", price: 220, rent: [18, 90, 250, 700, 875, 1050],houseCost: 150, group: "Red",       color: "#dc2626" },
  { id: 24, name: "কুমিল্লা টাউন",          short: "কুমিল্লা",        nameEn: "Cumilla Town",              shortEn: "Cumilla",       type: "PROPERTY", price: 240, rent: [20, 100, 300, 750, 925, 1100],houseCost: 150, group: "Red",       color: "#dc2626" },
  { id: 25, name: "চট্টগ্রাম স্টেশন",        short: "চট্টগ্রাম স্টেশন", nameEn: "Chittagong Railway Station",shortEn: "Ctg Stn",      type: "RAILROAD", price: 200, rent: [25, 50, 100, 200],           group: "Railroad",  color: "#1e293b" },
  { id: 26, name: "কক্সবাজার সৈকত",         short: "কক্সবাজার",       nameEn: "Cox's Bazar Beach",         shortEn: "Cox's Bazar",   type: "PROPERTY", price: 260, rent: [22, 110, 330, 800, 975, 1150],houseCost: 150, group: "Yellow",   color: "#facc15" },
  { id: 27, name: "বান্দরবান পাহাড়",        short: "বান্দরবান",       nameEn: "Bandarban Hills",           shortEn: "Bandarban",     type: "PROPERTY", price: 260, rent: [22, 110, 330, 800, 975, 1150],houseCost: 150, group: "Yellow",   color: "#facc15" },
  { id: 28, name: "ঢাকা ওয়াসা (পানি)",       short: "ঢাকা ওয়াসা",      nameEn: "Dhaka WASA Water Supply",   shortEn: "Dhaka WASA",    type: "UTILITY",  price: 150, group: "Utility",                     color: "#0284c7" },
  { id: 29, name: "সাজেক ভ্যালি",           short: "সাজেক ভ্যালি",    nameEn: "Sajek Valley",              shortEn: "Sajek Valley",  type: "PROPERTY", price: 280, rent: [24, 120, 360, 850, 1025, 1200],houseCost: 150, group: "Yellow",   color: "#facc15" },
  { id: 30, name: "জেলে যাও!",              short: "জেলে যাও",        nameEn: "Go To Jail!",               shortEn: "Go To Jail",    type: "GOTOJAIL", price: 0,   color: "#1e3a8a" },
  { id: 31, name: "মতিঝিল (ঢাকা)",          short: "মতিঝিল",         nameEn: "Motijheel (Dhaka)",         shortEn: "Motijheel",     type: "PROPERTY", price: 300, rent: [26, 130, 390, 900, 1100, 1275],houseCost: 200, group: "Green",    color: "#15803d" },
  { id: 32, name: "বারিধারা (ঢাকা)",         short: "বারিধারা",        nameEn: "Baridhara (Dhaka)",         shortEn: "Baridhara",     type: "PROPERTY", price: 300, rent: [26, 130, 390, 900, 1100, 1275],houseCost: 200, group: "Green",    color: "#15803d" },
  { id: 33, name: "ভাগ্য পরীক্ষা",          short: "ভাগ্য পরীক্ষা",   nameEn: "Community Chest",           shortEn: "Chest",         type: "CHEST",    price: 0,   color: "#db2777" },
  { id: 34, name: "চট্টগ্রাম পোর্ট সিটি",    short: "চট্টগ্রাম",        nameEn: "Chattogram Port City",      shortEn: "Chittagong",    type: "PROPERTY", price: 320, rent: [28, 150, 450, 1000, 1200, 1400],houseCost: 200, group: "Green",   color: "#15803d" },
  { id: 35, name: "কমলাপুর স্টেশন",         short: "কমলাপুর স্টেশন",  nameEn: "Kamalapur Railway Station", shortEn: "Kamalapur Stn", type: "RAILROAD", price: 200, rent: [25, 50, 100, 200],           group: "Railroad",  color: "#1e293b" },
  { id: 36, name: "সুযোগ গ্রহণ",            short: "সুযোগ গ্রহণ",     nameEn: "Chance",                    shortEn: "Chance",        type: "CHANCE",   price: 0,   color: "#15803d" },
  { id: 37, name: "বনানী (ঢাকা)",           short: "বনানী",          nameEn: "Banani (Dhaka)",            shortEn: "Banani",        type: "PROPERTY", price: 350, rent: [35, 175, 500, 1100, 1300, 1500],houseCost: 200, group: "DarkBlue", color: "#4338ca" },
  { id: 38, name: "বিলাস কর (Luxury Tax)",  short: "বিলাস কর",        nameEn: "Luxury Tax",                shortEn: "Luxury Tax",    type: "TAX",      price: 100, color: "#334155" },
  { id: 39, name: "গুলশান (ঢাকা)",          short: "গুলশান",         nameEn: "Gulshan (Dhaka)",           shortEn: "Gulshan",       type: "PROPERTY", price: 400, rent: [50, 200, 600, 1400, 1700, 2000],houseCost: 200, group: "DarkBlue", color: "#4338ca" }
];

export const COLOR_GROUPS: Record<string, number[]> = {
  Brown: [1, 3],
  LightBlue: [6, 8, 9],
  Pink: [11, 13, 14],
  Orange: [16, 18, 19],
  Red: [21, 23, 24],
  Yellow: [26, 27, 29],
  Green: [31, 32, 34],
  DarkBlue: [37, 39],
  Railroad: [5, 15, 25, 35],
  Utility: [12, 28]
};

export const CHANCE_CARDS: Card[] = [
  { id: 1,  text: "সোজা যাত্রা শুরু ঘরে চলে যান! বোনাস হিসেবে ৳২০০ পাবেন।", textEn: "Advance to GO! Collect ৳200 bonus.", action: "MOVE_TO", target: 0 },
  { id: 2,  text: "গুলশানে দাওয়াত পেয়েছেন! সরাসরি গুলশান চলে যান।", textEn: "Invited to Gulshan! Move directly to Gulshan.", action: "MOVE_TO", target: 39 },
  { id: 3,  text: "কুমিল্লার রসমালাই খেতে চলুন! পথে যাত্রা শুরু পার হলে ৳২০০ পাবেন।", textEn: "Take a trip to Cumilla! If you pass GO, collect ৳200.", action: "MOVE_TO", target: 24 },
  { id: 4,  text: "ফার্মগেটের জ্যাম কাটিয়ে সোজা ফার্মগেট পৌঁছে যান!", textEn: "Beat the Farmgate traffic! Move directly to Farmgate.", action: "MOVE_TO", target: 11 },
  { id: 5,  text: "চলুন চা-বাগানের শহর সিলেটে! সরাসরি সিলেট স্টেশনে যান।", textEn: "Visit the tea city! Go directly to Sylhet Station.", action: "MOVE_TO", target: 5 },
  { id: 6,  text: "শেয়ার বাজারে দারুণ লাভ! ব্যাংক থেকে ৳৫০ পেয়ে গেলেন।", textEn: "Stock market profit! Collect ৳50 from the Bank.", action: "CASH", amount: 50 },
  { id: 7,  text: "আপনার ভিডিও রিলস ভাইরাল হয়েছে! পুরস্কার হিসেবে ৳১৫০ পেলেন।", textEn: "Your video went viral! Collect ৳150 reward.", action: "CASH", amount: 150 },
  { id: 8,  text: "ট্রাফিক সিগন্যাল ভেঙে ধরা পড়েছেন! জরিমানা দিন ৳১৫।", textEn: "Speeding ticket! Pay traffic fine of ৳15.", action: "CASH", amount: -15 },
  { id: 9,  text: "গুলিস্তানের ভিড়ে একটু উল্টো পথে চলে গেছেন! ৩ ঘর পিছিয়ে যান।", textEn: "Lost in the crowd! Go back 3 spaces.", action: "MOVE_REL", delta: -3 },
  { id: 10, text: "পুলিশ ধরে ফেলেছে! সোজা জেলে যান, যাত্রা শুরুর বোনাস পাবেন না।", textEn: "Police arrest! Go directly to Jail. Do not pass GO.", action: "JAIL" },
  { id: 11, text: "জেল থেকে মুক্তির বিশেষ কার্ড পেলেন! বিপদের সময় কাজে লাগবে।", textEn: "Get Out of Jail Free card! Keep until needed.", action: "JAIL_CARD" },
  { id: 12, text: "বাড়িঘর মেরামতের সময় এসেছে! প্রতি বাড়ির জন্য ৳২৫ আর হোটেলের জন্য ৳১০০ দিন।", textEn: "Property repairs! Pay ৳25 per house and ৳100 per hotel.", action: "REPAIRS", house: 25, hotel: 100 },
  { id: 13, text: "এলাকার নতুন চেয়ারম্যান হয়েছেন! সবাইকে ৳৫০ করে চা-নাস্তা খাওয়ান।", textEn: "Elected Chairman! Pay each player ৳50 for treats.", action: "PAY_ALL", amount: 50 }
];

export const CHEST_CARDS: Card[] = [
  { id: 1,  text: "যাত্রা শুরু ঘরে চলে যান আর ৳২০০ বুঝে নিন!", textEn: "Advance to GO and collect ৳200!", action: "MOVE_TO", target: 0 },
  { id: 2,  text: "ব্যাংকের হিসাবে বাড়তি ৳২০০ জমা হয়েছে! খুশি মনে নিয়ে নিন।", textEn: "Bank error in your favor! Collect ৳200.", action: "CASH", amount: 200 },
  { id: 3,  text: "জ্বর-সর্দি আর ডাক্তারের ভিজিট বাবদ ৳৫০ খরচ হলো।", textEn: "Doctor fee and medicine! Pay ৳50.", action: "CASH", amount: -50 },
  { id: 4,  text: "পুরোনো বাইকটা ভালো দামে বেচে ৳৫০ হাতে পেলেন!", textEn: "Sold your old bike! Collect ৳50.", action: "CASH", amount: 50 },
  { id: 5,  text: "ঈদ বোনাস এসে গেছে! ব্যাংক থেকে ৳১০০ বুঝে নিন।", textEn: "Eid bonus arrived! Receive ৳100 from Bank.", action: "CASH", amount: 100 },
  { id: 6,  text: "আয়কর রিফান্ড বাবদ ৳২০ ফেরত পেয়ে গেছেন।", textEn: "Income tax refund! Collect ৳20.", action: "CASH", amount: 20 },
  { id: 7,  text: "মামার বাড়ি গিয়ে ৳১০০ ঈদ সালামি পেলেন!", textEn: "Eid gift from relatives! Collect ৳100.", action: "CASH", amount: 100 },
  { id: 8,  text: "বন্ধুদের কাচ্চি বিরিয়ানি ট্রিট দিতে গিয়ে ৳১০০ খরচ হলো!", textEn: "Biryani dinner party for friends! Pay ৳100.", action: "CASH", amount: -100 },
  { id: 9,  text: "কলেজের টিউশন ফি দেওয়ার সময় হলো, ৳৫০ জমা দিন।", textEn: "College tuition fee due! Pay ৳50.", action: "CASH", amount: -50 },
  { id: 10, text: "পাড়ার ক্যারম টুর্নামেন্টে রানার্সআপ হয়ে ৳১০ জিতলেন!", textEn: "Runner-up in carrom tournament! Win ৳10.", action: "CASH", amount: 10 },
  { id: 11, text: "দাদার জমির ভাগের টাকা থেকে ৳১০০ হাতে এল!", textEn: "Ancestral inheritance received! Collect ৳100.", action: "CASH", amount: 100 },
  { id: 12, text: "আজ আপনার জন্মদিন! সবার কাছ থেকে ৳২৫ করে উপহার নিন!", textEn: "It is your birthday! Collect ৳25 gift from everyone.", action: "COLLECT_ALL", amount: 25 },
  { id: 13, text: "জেল থেকে মুক্তির বিশেষ কার্ড পেয়ে গেলেন!", textEn: "Get Out of Jail Free card!", action: "JAIL_CARD" },
  { id: 14, text: "পুরোনো মামলার ওয়ারেন্ট! এখনই সোজা জেলে যেতে হবে।", textEn: "Old legal warrant! Go directly to Jail.", action: "JAIL" }
];

export const PLAYER_PALETTE = ['#dc2626', '#2563eb', '#eab308', '#9333ea', '#0891b2', '#db2777'];
export const TOKEN_LIST: { id: PlayerTokenType; label: string; labelEn: string; icon: string }[] = [
  { id: 'sports',   label: 'স্পোর্টস জিটি',   labelEn: 'Sports GT',     icon: '🏎️' },
  { id: 'car',      label: 'ক্লাসিক সেডান',  labelEn: 'Classic Sedan', icon: '🚗' },
  { id: 'suv',      label: 'লাক্সারি এসইউভি', labelEn: 'Luxury SUV',    icon: '🚙' },
  { id: 'roadster', label: 'রোডস্টার',       labelEn: 'Roadster',      icon: '🚕' },
  { id: 'pickup',   label: 'পাওয়ার পিকআপ',   labelEn: '4x4 Pickup',    icon: '🛻' },
  { id: 'hyper',    label: 'সুপার হাইপারকার', labelEn: 'Hypercar',      icon: '🚓' },
];

export function normalizeCarToken(token?: string | null): PlayerTokenType {
  switch (token) {
    case 'sports':
    case 'tophat':
      return 'sports';
    case 'suv':
    case 'ship':
      return 'suv';
    case 'roadster':
    case 'thimble':
      return 'roadster';
    case 'pickup':
    case 'boot':
      return 'pickup';
    case 'hyper':
    case 'crown':
      return 'hyper';
    case 'car':
    default:
      return 'car';
  }
}

export function getTokenMeta(tokenId?: string | null) {
  const norm = normalizeCarToken(tokenId);
  return TOKEN_LIST.find((t) => t.id === norm) || TOKEN_LIST[0];
}

export const BOT_NAMES = [
  'জমিদার কাশেম',
  'নবাব মফিজ',
  'চৌধুরী সাহেব',
  'বেগম গোল্ড',
  'কোটিপতি কুদ্দুস'
];

export const BOT_NAMES_EN = [
  'Zamindar Kashem',
  'Nawab Mofiz',
  'Chowdhury Shaheb',
  'Begum Gold',
  'Kuddus Millionaire'
];

export const BOARD_SIZE = 24;
export const CORNER_SIZE = 3.2;
export const TILE_WIDTH = (BOARD_SIZE - CORNER_SIZE * 2) / 9;
