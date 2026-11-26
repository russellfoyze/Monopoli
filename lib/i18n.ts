import { BoardTile, Card, PlayerTokenType, TOKEN_LIST, BOT_NAMES, BOT_NAMES_EN } from './boardData';

export type Language = 'bn' | 'en';

export const TRANSLATIONS = {
  bn: {
    // App Branding
    appTitle: 'বাংলা মনোপলি',
    appTitle3D: '3D Edition',
    appSubtitle: 'ধনী হবার মজার খেলা',
    loading: 'বাংলা মনোপলি ৩ডি লোড হচ্ছে...',
    loadingSubtitle: 'ধনী হবার মজার খেলা • প্রস্তুত হচ্ছে',

    // Lobby
    lobbyTitle: 'ধনী হবার মজার খেলা',
    lobbyBadge: '3D Edition',
    lobbySubtitle: '৪০টি বাংলাদেশি শহর • রিয়েল-টাইম অডিও রিঅ্যাকশন • ২ থেকে ৬ জন প্লেয়ার',
    playerProfile: 'আপনার প্রোফাইল ও ৩ডি গুটি',
    guestPlayer: 'অতিথি খেলোয়াড়',
    yourName: 'আপনার নাম',
    chooseToken: 'আপনার পছন্দের ৩ডি গুটি বেছে নিন',
    playerList: 'খেলোয়াড় তালিকা',
    addBot: '+ AI বট যোগ করুন',
    removeBot: 'বট বাদ দিন',
    playerBadge: 'খেলোয়াড়',
    botBadge: 'AI বট',
    youBadge: 'আপনি',
    rulesAndOptions: 'খেলার নিয়ম ও অপশন',
    startingCash: 'শুরুর টাকা',
    cashFast: '৳১,০০০ (দ্রুত)',
    cashClassic: '৳১,৫০০ (ক্লাসিক)',
    cashRich: '৳২,০০০ (ধনী)',
    cashTycoon: '৳২,৫০০ (কোটিপতি)',
    doubleRent: 'ডাবল ভাড়া (Full Set x2)',
    doubleRentDesc: 'একই রঙের সব এলাকা কিনলে ২ গুণ ভাড়া',
    freeParkingPot: 'বিশ্রামাগার জ্যাকপট',
    freeParkingPotDesc: 'সব ট্যাক্স ও জরিমানা বিশ্রামাগারে জমা হবে',
    liveAuctions: 'লাইভ নিলাম (Auction)',
    liveAuctionsDesc: 'জায়গা না কিনলে নিলামে উঠবে',
    jailRent: 'জেলে থেকেও ভাড়া আদায়',
    jailRentDesc: 'জেলে বন্দি থাকলেও ভাড়া পাবেন',
    goBonusDouble: 'যাত্রা শুরু বোনাস (৳৪০০)',
    goBonusDoubleDesc: 'সরাসরি ঘরে পড়লে ডাবল বোনাস',
    startGameBtn: '🎲 খেলা শুরু করুন! (চলো জমে যাক!)',
    waitingForHostBtn: '⏳ হোস্ট খেলা শুরু করার অপেক্ষায়...',
    shareHint: '💡 উপরের রুম লিংক বা কোড বন্ধুদের পাঠিয়ে একসাথে খেলুন, অথবা ৬ জন পর্যন্ত AI বটের সাথে খেলুন!',
    roomCodePlaceholder: 'বন্ধুর রুম কোড বা লিংক দিন...',
    joinRoomBtn: 'রুমে যোগ দিন',
    reconnectBtn: 'পুনরায় সংযোগ',
    newRoomBtn: '+ নতুন রুম',
    connectingToRoom: 'রুমে যোগ দেওয়া হচ্ছে...',
    reconnectingToHost: 'হোস্টের সাথে পুনরায় সংযোগ হচ্ছে...',
    tryAgainBtn: 'আবার চেষ্টা করুন',
    makeOwnRoomBtn: '+ নিজের রুম বানান',
    roomCodeLabel: 'রুম কোড:',
    copyInviteLink: 'লিংক কপি',
    copiedLink: '✓ কপি হয়েছে',
    connectedToHost: '🟢 হোস্টের রুমে যুক্ত হয়েছেন',
    connectingOnline: 'অনলাইন রুম চালু হচ্ছে...',

    // In-game HUD
    turnText: 'পালা',
    readyToRoll: 'চালার জন্য প্রস্তুত',
    totalText: 'মোট:',
    doublesText: 'ডাবল!',
    rollDiceBtn: '🎲 ছক্কা চালুন',
    bailBtn: '🔓 জামিন (৳50)',
    jailCardBtn: '🎫 জেল কার্ড',
    buyBtn: 'কিনুন:',
    passBtn: '⏭️ পাস',
    auctionBtn: '🔨 নিলাম',
    endTurnBtn: 'পালা শেষ ⏭️',
    bankruptBtn: '🏳️ দেউলিয়া ঘোষণা',
    waitingTurn: '⏳ {name}...',
    freeParkingLcd: '🪑 ৳{amount}',
    propertiesBtn: 'সম্পত্তি',
    tradeBtn: 'চুক্তি',
    chatBtn: 'আড্ডা',
    soundsBtn: 'সাউন্ড',
    cameraMenu: 'ক্যামেরা',
    optionsMenu: 'অপশন',
    cameraTop: 'উপর',
    cameraClassic: 'ক্লাসিক',
    cameraFollow: 'গুটি ফলো',
    currentLocation: 'বর্তমান অবস্থান',
    viewDeed: 'দলিল ↗',
    unownedTile: 'মূল্য: ৳{price} • উন্মুক্ত',
    specialTile: 'বোর্ড স্পেশাল ঘর',
    ownerLabel: 'মালিক: {name}',
    inJailLabel: 'জেলে বন্দি',
    inJailBadge: '🔒 জেল',

    // Options Menu
    optionsTitle: '⚙️ খেলার অপশন',
    copyFriendLink: '🔗 বন্ধুদের আমন্ত্রণ লিংক কপি',
    soundOn: '🔊 সাউন্ড চালু আছে',
    soundOff: '🔇 সাউন্ড বন্ধ আছে',
    toggleBtn: 'বদলান',
    languageToggle: '🌐 ভাষা / Language',
    activeRules: '📜 চালু থাকা নিয়ম:',
    ruleStarting: 'শুরু ৳{amount}',
    ruleDoubleRent: 'ডাবল ভাড়া',
    ruleParkingPot: 'বিশ্রামাগার পট',
    ruleLiveAuction: 'লাইভ নিলাম',
    clickTileTip: '💡 বোর্ডের যেকোনো ঘরে ক্লিক করলে জমির দলিল দেখা যাবে।',
    backToLobbyBtn: '🔄 লবিতে ফিরুন / নতুন খেলা',

    // Chat Drawer
    chatTitle: '💬 আড্ডা ও খবর',
    tabAll: 'সব',
    tabChat: 'মেসেজ',
    noMessages: 'এখনো কোনো মেসেজ নেই। নিচে লিখুন অথবা খেলোয়াড়ের আইকনে ক্লিক করে চ্যাট করুন!',
    chatPlaceholder: 'মেসেজ লিখুন...',
    sendBtn: 'পাঠান',

    // Modals
    deedTitle: 'জমির দলিল',
    deedRentTable: 'ভাড়া তালিকা',
    deedBaseRent: 'খালি জমির ভাড়া:',
    deedHouse1: '১টি বাড়ি থাকলে:',
    deedHouse2: '২টি বাড়ি থাকলে:',
    deedHouse3: '৩টি বাড়ি থাকলে:',
    deedHouse4: '৪টি বাড়ি থাকলে:',
    deedHotel: '১টি হোটেল থাকলে:',
    deedHouseCost: 'প্রতিটি বাড়ি/হোটেল নির্মাণ খরচ:',
    deedMortgageValue: 'বন্ধক রাখলে পাবেন:',
    deedUnmortgageCost: 'বন্ধক ছাড়ানোর খরচ (+১০%):',
    deedSetBonus: '⭐ ফুল সেট বোনাস: এই রঙের সব এলাকা কিনলে খালি জমির ভাড়া দ্বিগুণ হবে!',
    deedBuildHouse: '🏗️ বাড়ি বানান (৳{cost})',
    deedSellHouse: '💰 বাড়ি বিক্রি (+৳{refund})',
    deedMortgage: '🏦 বন্ধক রাখুন (+৳{val})',
    deedUnmortgage: '🔓 বন্ধক ছাড়ান (-৳{cost})',
    deedTradeWithOwner: '🤝 মালিকের সাথে চুক্তি করুন',
    deedClose: 'বন্ধ করুন',
    deedMortgagedBadge: '⚠️ এই জমিটি বর্তমানে ব্যাংকে বন্ধক রাখা আছে (ভাড়া প্রযোজ্য নয়)',

    // Auction
    auctionTitle: '🔨 লাইভ নিলাম (AUCTION)',
    auctionHighestBid: 'বর্তমান সর্বোচ্চ দর',
    auctionLeader: 'সর্বোচ্চ দরদাতা: {name}',
    auctionNoBids: 'এখনো কেউ দর হাঁকেনি',
    auctionYouLeading: '✅ আপনিই এখন সর্বোচ্চ দরদাতা!',
    auctionBankruptNotice: '💀 আপনি দেউলিয়া হয়ে গেছেন — এখন কেবল লাইভ নিলাম দেখছেন।',
    auctionLiveNotice: 'অন্যান্য খেলোয়াড় ও বটরা লাইভ নিলামে অংশ নিচ্ছে',

    // Trade
    tradeTitle: '🤝 জমি বেচাকেনা ও চুক্তি (Trade)',
    tradeIncomingTitle: 'নতুন চুক্তির প্রস্তাব!',
    tradeOffersYou: '{name} আপনাকে দিচ্ছেন:',
    tradeRequestsYou: 'বিনিময়ে আপনার কাছে চাইছেন:',
    tradeCash: 'নগদ: ৳{amount}',
    tradeNoProps: 'কোনো জমি নয়',
    tradeMortgagedTag: '(বন্ধক)',
    tradeSelectPartner: 'পার্টনার নির্বাচন করুন (খেলোয়াড়ের আইকনে ক্লিক করুন):',
    tradeYouGive: 'আপনি দেবেন ({name})',
    tradeYouWant: 'আপনি চাইছেন ({name})',
    tradeBalance: 'ব্যালেন্স: ৳{amount}',
    tradeGiving: 'দিচ্ছেন:',
    tradeReceiving: 'পাচ্ছেন:',
    tradeNoPropsAvailable: 'বাড়ি ছাড়া কোনো জমি নেই',
    tradeCannotAccept: '⚠️ পর্যাপ্ত টাকা বা জমি না থাকায় এই প্রস্তাবটি এখন গ্রহণ করা যাবে না।',
    tradeDecline: 'না, দরকার নেই ✕',
    tradeAccept: 'চুক্তি পাকা! ✅',
    tradeSendOffer: 'প্রস্তাব পাঠান 🤝',
    tradeCancel: 'বাতিল',
    tradeBankruptNotice: '💀 দেউলিয়া হওয়ার পর নতুন চুক্তি করা যায় না!',
    tradeNoOpponents: 'চুক্তি করার মতো কোনো সক্রিয় প্রতিপক্ষ নেই!',

    // Properties
    propsTitle: '🏠 আপনার সম্পত্তি ({count})',
    propsEmpty: 'আপনার এখনো কোনো জমি বা সম্পত্তি নেই! বোর্ডে চক্কর দিয়ে জমি কিনুন।',
    propsMortgagedBadge: '⚠️ বন্ধক রাখা',
    propsInspectBtn: 'দলিল দেখুন ↗',

    // Victory
    victoryTitle: '★ GAME OVER • চ্যাম্পিয়ন ★',
    victoryHeading: 'বাংলার সেরা কোটিপতি!',
    victoryDesc: '{name} ৳{money} আর বিশাল সম্পত্তি নিয়ে আজকের খেলায় চ্যাম্পিয়ন হয়েছেন!',
    victoryRestart: '🔄 নতুন খেলা শুরু করুন',

    // Card Modal
    cardChance: 'সুযোগ গ্রহণ',
    cardChest: 'ভাগ্য পরীক্ষা',
    cardOkBtn: 'ঠিক আছে ✓',

    // Soundboard
    soundboardTitle: '🎙️ মজার ডায়লগ ও সাউন্ড',
    soundboardClose: '✕',
    soundboardPill: 'সাউন্ড',
  },
  en: {
    // App Branding
    appTitle: 'Bangla Monopoly',
    appTitle3D: '3D Edition',
    appSubtitle: 'The Fun Game of Getting Rich',
    loading: 'Loading Bangla Monopoly 3D...',
    loadingSubtitle: 'The Fun Game of Getting Rich • Preparing Board',

    // Lobby
    lobbyTitle: 'The Fun Game of Getting Rich',
    lobbyBadge: '3D Edition',
    lobbySubtitle: '40 Bangladeshi Cities • Real-Time Audio Reactions • 2 to 6 Players',
    playerProfile: 'Your Profile & 3D Token',
    guestPlayer: 'Guest Player',
    yourName: 'Your Name',
    chooseToken: 'Choose Your 3D Token',
    playerList: 'Player Roster',
    addBot: '+ Add AI Bot',
    removeBot: 'Remove Bot',
    playerBadge: 'Player',
    botBadge: 'AI Bot',
    youBadge: 'You',
    rulesAndOptions: 'House Rules & Options',
    startingCash: 'Starting Cash',
    cashFast: '৳1,000 (Fast)',
    cashClassic: '৳1,500 (Classic)',
    cashRich: '৳2,000 (Rich)',
    cashTycoon: '৳2,500 (Tycoon)',
    doubleRent: 'Double Rent (Full Set x2)',
    doubleRentDesc: 'Double rent on unimproved properties of a full color set',
    freeParkingPot: 'Free Parking Jackpot',
    freeParkingPotDesc: 'All taxes and fines collect in the center Free Parking pot',
    liveAuctions: 'Live Auctions',
    liveAuctionsDesc: 'Unpurchased properties are auctioned to the highest bidder',
    jailRent: 'Collect Rent in Jail',
    jailRentDesc: 'Continue earning rent even while serving time in Jail',
    goBonusDouble: 'Direct GO Bonus (৳400)',
    goBonusDoubleDesc: 'Landing directly on GO pays double bonus (৳400)',
    startGameBtn: '🎲 Start Game! (Let\'s Play!)',
    waitingForHostBtn: '⏳ Waiting for host to start...',
    shareHint: '💡 Share the room link with friends to play multiplayer, or add up to 6 AI bots!',
    roomCodePlaceholder: 'Enter room code or link...',
    joinRoomBtn: 'Join Room',
    reconnectBtn: 'Reconnect',
    newRoomBtn: '+ New Room',
    connectingToRoom: 'Joining room...',
    reconnectingToHost: 'Reconnecting to host...',
    tryAgainBtn: 'Try Again',
    makeOwnRoomBtn: '+ Create My Own Room',
    roomCodeLabel: 'Room Code:',
    copyInviteLink: 'Copy Link',
    copiedLink: '✓ Copied',
    connectedToHost: '🟢 Connected to host room',
    connectingOnline: 'Starting online room...',

    // In-game HUD
    turnText: 'Turn',
    readyToRoll: 'Ready to roll dice',
    totalText: 'Total:',
    doublesText: 'Doubles!',
    rollDiceBtn: '🎲 Roll Dice',
    bailBtn: '🔓 Pay Bail (৳50)',
    jailCardBtn: '🎫 Jail Card',
    buyBtn: 'Buy:',
    passBtn: '⏭️ Pass',
    auctionBtn: '🔨 Auction',
    endTurnBtn: 'End Turn ⏭️',
    bankruptBtn: '🏳️ Declare Bankruptcy',
    waitingTurn: '⏳ {name}...',
    freeParkingLcd: '🪑 ৳{amount}',
    propertiesBtn: 'Properties',
    tradeBtn: 'Trade',
    chatBtn: 'Chat',
    soundsBtn: 'Sounds',
    cameraMenu: 'Camera',
    optionsMenu: 'Options',
    cameraTop: 'Top View',
    cameraClassic: 'Classic',
    cameraFollow: 'Follow Pawn',
    currentLocation: 'Current Position',
    viewDeed: 'Deed ↗',
    unownedTile: 'Price: ৳{price} • Unowned',
    specialTile: 'Board Special Space',
    ownerLabel: 'Owner: {name}',
    inJailLabel: 'In Jail',
    inJailBadge: '🔒 Jail',

    // Options Menu
    optionsTitle: '⚙️ Game Options',
    copyFriendLink: '🔗 Copy Friend Invite Link',
    soundOn: '🔊 Sound is ON',
    soundOff: '🔇 Sound is OFF',
    toggleBtn: 'Toggle',
    languageToggle: '🌐 Language / ভাষা',
    activeRules: '📜 Active Rules:',
    ruleStarting: 'Start ৳{amount}',
    ruleDoubleRent: 'Double Rent',
    ruleParkingPot: 'Free Parking Pot',
    ruleLiveAuction: 'Live Auctions',
    clickTileTip: '💡 Click any space on the 3D board to inspect its Title Deed.',
    backToLobbyBtn: '🔄 Return to Lobby / New Game',

    // Chat Drawer
    chatTitle: '💬 Chat & Event Logs',
    tabAll: 'All',
    tabChat: 'Chat',
    noMessages: 'No messages yet. Say hello or click a player avatar to chat!',
    chatPlaceholder: 'Type a message...',
    sendBtn: 'Send',

    // Modals
    deedTitle: 'Title Deed',
    deedRentTable: 'Rent Schedule',
    deedBaseRent: 'Rent (Site Only):',
    deedHouse1: 'With 1 House:',
    deedHouse2: 'With 2 Houses:',
    deedHouse3: 'With 3 Houses:',
    deedHouse4: 'With 4 Houses:',
    deedHotel: 'With Hotel:',
    deedHouseCost: 'Building Cost (per House/Hotel):',
    deedMortgageValue: 'Mortgage Value:',
    deedUnmortgageCost: 'Unmortgage Cost (+10%):',
    deedSetBonus: '⭐ Full Set Bonus: Owning all properties in this color group doubles base rent!',
    deedBuildHouse: '🏗️ Build House (৳{cost})',
    deedSellHouse: '💰 Sell House (+৳{refund})',
    deedMortgage: '🏦 Mortgage (+৳{val})',
    deedUnmortgage: '🔓 Unmortgage (-৳{cost})',
    deedTradeWithOwner: '🤝 Trade with Owner',
    deedClose: 'Close',
    deedMortgagedBadge: '⚠️ This property is currently mortgaged (no rent collected).',

    // Auction
    auctionTitle: '🔨 Live Auction',
    auctionHighestBid: 'Current Highest Bid',
    auctionLeader: 'Highest Bidder: {name}',
    auctionNoBids: 'No bids placed yet',
    auctionYouLeading: '✅ You are currently the highest bidder!',
    auctionBankruptNotice: '💀 You are bankrupt — currently spectating the live auction.',
    auctionLiveNotice: 'Other players and AI bots are bidding live',

    // Trade
    tradeTitle: '🤝 Property Trade & Negotiation',
    tradeIncomingTitle: 'New Trade Offer!',
    tradeOffersYou: '{name} offers you:',
    tradeRequestsYou: 'In exchange requests:',
    tradeCash: 'Cash: ৳{amount}',
    tradeNoProps: 'No properties',
    tradeMortgagedTag: '(Mortgaged)',
    tradeSelectPartner: 'Select Partner (Click a player token):',
    tradeYouGive: 'You will give ({name})',
    tradeYouWant: 'You want ({name})',
    tradeBalance: 'Balance: ৳{amount}',
    tradeGiving: 'Giving:',
    tradeReceiving: 'Receiving:',
    tradeNoPropsAvailable: 'No unimproved properties available to trade',
    tradeCannotAccept: '⚠️ Cannot accept: insufficient cash or properties.',
    tradeDecline: 'Decline ✕',
    tradeAccept: 'Accept Deal! ✅',
    tradeSendOffer: 'Send Offer 🤝',
    tradeCancel: 'Cancel',
    tradeBankruptNotice: '💀 Bankrupt players cannot enter new trade negotiations!',
    tradeNoOpponents: 'No active opponents available to trade with!',

    // Properties
    propsTitle: '🏠 Your Properties ({count})',
    propsEmpty: 'You do not own any properties yet! Roll the dice and buy unowned tiles.',
    propsMortgagedBadge: '⚠️ Mortgaged',
    propsInspectBtn: 'Inspect Deed ↗',

    // Victory
    victoryTitle: '★ GAME OVER • CHAMPION ★',
    victoryHeading: 'Ultimate Monopoly Tycoon!',
    victoryDesc: '{name} won the match as champion with ৳{money} and an empire of properties!',
    victoryRestart: '🔄 Start New Game',

    // Card Modal
    cardChance: 'Chance',
    cardChest: 'Community Chest',
    cardOkBtn: 'Got it ✓',

    // Soundboard
    soundboardTitle: '🎙️ Voice Clips & Memes',
    soundboardClose: '✕',
    soundboardPill: 'Sounds',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.bn;

export function t(key: TranslationKey, lang: Language = 'bn', params?: Record<string, string | number>): string {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.bn;
  let str: string = dict[key] || TRANSLATIONS.bn[key] || '';
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
    });
  }
  return str;
}

export function getTileName(tile: BoardTile | null | undefined, lang: Language): string {
  if (!tile) return '';
  if (lang === 'en' && tile.nameEn) return tile.nameEn;
  return tile.name;
}

export function getTileShort(tile: BoardTile | null | undefined, lang: Language): string {
  if (!tile) return '';
  if (lang === 'en' && tile.shortEn) return tile.shortEn;
  return tile.short;
}

export function getTokenLabel(tokenId: PlayerTokenType, lang: Language): string {
  const tok = TOKEN_LIST.find((t) => t.id === tokenId);
  if (!tok) return tokenId;
  return lang === 'en' ? tok.labelEn || tok.label : tok.label;
}

export function getCardText(card: Card | null | undefined, lang: Language): string {
  if (!card) return '';
  if (lang === 'en' && card.textEn) return card.textEn;
  return card.text;
}

export function getBotName(index: number, lang: Language): string {
  if (lang === 'en') {
    return BOT_NAMES_EN[index % BOT_NAMES_EN.length] || `Bot-${index + 1}`;
  }
  return BOT_NAMES[index % BOT_NAMES.length] || `বট-${index + 1}`;
}
