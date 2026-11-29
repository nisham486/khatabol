const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'khata.json');

app.use(express.json({ limit: '1mb' }));

// Gracefully handle malformed JSON payloads without crashing
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON request body.' });
  }
  return next(err);
});

app.use(express.static(path.join(__dirname, 'public')));

// ---------------------------------------------------------------------------
// Persistent JSON Storage & Clean Demo Seed Helpers
// ---------------------------------------------------------------------------

function buildSeedLedger() {
  const today = new Date().toISOString().slice(0, 10);
  return {
    shopName: 'Laxmi Kirana & General Store',
    ownerName: 'Mahesh Bhai',
    currency: 'INR',
    customers: [
      {
        id: 'cust_ramesh',
        name: 'Ramesh',
        phone: '+91 98765 43210',
        balance: 50,
        lastActivity: `${today}T09:15:00.000Z`
      },
      {
        id: 'cust_suresh',
        name: 'Suresh',
        phone: '+91 98234 56789',
        balance: 210,
        lastActivity: `${today}T10:30:00.000Z`
      },
      {
        id: 'cust_priya',
        name: 'Priya',
        phone: '+91 99112 23344',
        balance: 48,
        lastActivity: `${today}T11:05:00.000Z`
      },
      {
        id: 'cust_anita',
        name: 'Anita',
        phone: '+91 97654 32109',
        balance: 0,
        lastActivity: `${today}T08:45:00.000Z`
      }
    ],
    transactions: [
      {
        id: 'tx_1004',
        type: 'SALE',
        customerId: 'cust_priya',
        customerName: 'Priya',
        items: [{ name: 'Sugar', qty: 1, unit: 'kg', rate: 48, amount: 48 }],
        total: 48,
        paid: 0,
        udhaar: 48,
        paymentMode: 'UDHAAR',
        rawTranscript: 'Priya 1 kilo sugar 48 baaki udhaar',
        language: 'hi-IN',
        timestamp: `${today}T11:05:00.000Z`
      },
      {
        id: 'tx_1003',
        type: 'SALE',
        customerId: 'cust_suresh',
        customerName: 'Suresh',
        items: [
          { name: 'Biscuit', qty: 5, unit: 'packet', rate: 20, amount: 100 },
          { name: 'Tea Powder', qty: 2, unit: 'kg', rate: 180, amount: 360 }
        ],
        total: 460,
        paid: 250,
        udhaar: 210,
        paymentMode: 'UPI',
        rawTranscript: 'Suresh 5 packet biscuit 20, 2 kg tea 180, 250 UPI paid rest udhaar',
        language: 'en-IN',
        timestamp: `${today}T10:30:00.000Z`
      },
      {
        id: 'tx_1002',
        type: 'SALE',
        customerId: 'cust_ramesh',
        customerName: 'Ramesh',
        items: [
          { name: 'Rice', qty: 2, unit: 'kg', rate: 60, amount: 120 },
          { name: 'Milk', qty: 1, unit: 'packet', rate: 30, amount: 30 }
        ],
        total: 150,
        paid: 100,
        udhaar: 50,
        paymentMode: 'CASH',
        rawTranscript: 'Ramesh 2 kilo rice 60, 1 packet milk 30, 100 cash diya baaki udhaar',
        language: 'hi-IN',
        timestamp: `${today}T09:15:00.000Z`
      },
      {
        id: 'tx_1001',
        type: 'SALE',
        customerId: 'cust_anita',
        customerName: 'Anita',
        items: [{ name: 'Toor Dal', qty: 1, unit: 'kg', rate: 140, amount: 140 }],
        total: 140,
        paid: 140,
        udhaar: 0,
        paymentMode: 'UPI',
        rawTranscript: 'Anita 1 kilo toor dal 140 UPI paid',
        language: 'en-IN',
        timestamp: `${today}T08:45:00.000Z`
      }
    ]
  };
}

/**
 * Ensure data directory and khata.json exist on disk.
 */
function ensureStorage() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(buildSeedLedger(), null, 2), 'utf8');
  }
}

/**
 * Read the full ledger from disk safely.
 */
function readLedger() {
  ensureStorage();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      shopName: parsed.shopName || 'Laxmi Kirana & General Store',
      ownerName: parsed.ownerName || 'Mahesh Bhai',
      currency: parsed.currency || 'INR',
      customers: Array.isArray(parsed.customers) ? parsed.customers : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : []
    };
  } catch (err) {
    console.error('Error reading khata.json, returning clean seed:', err.message);
    return buildSeedLedger();
  }
}

/**
 * Persist the full ledger to disk atomically.
 */
function writeLedger(ledger) {
  ensureStorage();
  const tempFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(ledger, null, 2), 'utf8');
  fs.renameSync(tempFile, DATA_FILE);
}

/**
 * Compute daily (today) and overall summary metrics from ledger data.
 */
function computeSummary(ledger) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayTxs = ledger.transactions.filter(
    (tx) => typeof tx.timestamp === 'string' && tx.timestamp.slice(0, 10) === todayStr
  );

  let totalSales = 0;
  let cashCollected = 0;
  let upiCollected = 0;
  let newUdhaar = 0;
  let repaymentsToday = 0;

  for (const tx of todayTxs) {
    if (tx.type === 'SALE') {
      totalSales += Number(tx.total) || 0;
      newUdhaar += Number(tx.udhaar) || 0;
      if (tx.paymentMode === 'CASH') {
        cashCollected += Number(tx.paid) || 0;
      } else if (tx.paymentMode === 'UPI') {
        upiCollected += Number(tx.paid) || 0;
      }
    } else if (tx.type === 'PAYMENT') {
      const amt = Number(tx.paid) || 0;
      repaymentsToday += amt;
      if (tx.paymentMode === 'CASH') {
        cashCollected += amt;
      } else if (tx.paymentMode === 'UPI') {
        upiCollected += amt;
      }
    }
  }

  const totalPendingUdhaar = ledger.customers.reduce(
    (sum, c) => sum + Math.max(0, Number(c.balance) || 0),
    0
  );

  const topPending = [...ledger.customers]
    .filter((c) => (Number(c.balance) || 0) > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 5);

  return {
    date: todayStr,
    transactionCountToday: todayTxs.length,
    totalSales,
    cashCollected,
    upiCollected,
    newUdhaar,
    repaymentsToday,
    totalPendingUdhaar,
    topPending
  };
}

// ---------------------------------------------------------------------------
// Code-Mixed Indian Voice Intent & Entity Parser (kn-IN, hi-IN, ta-IN, te-IN, en-IN)
// ---------------------------------------------------------------------------

const NUMBER_WORDS = {
  ek: 1, one: 1, ondu: 1, onnu: 1, okati: 1,
  do: 2, two: 2, eradu: 2, rendu: 2,
  teen: 3, three: 3, mooru: 3, moonu: 3, mudu: 3,
  chaar: 4, char: 4, four: 4, naalku: 4, naalu: 4, nalugu: 4,
  paanch: 5, panch: 5, five: 5, aidu: 5, anju: 5,
  chhah: 6, che: 6, six: 6, aaru: 6,
  saat: 7, seven: 7, elu: 7, ezhu: 7, edu: 7,
  aath: 8, eight: 8, entu: 8, ettu: 8, enimidi: 8,
  nau: 9, nine: 9, ombattu: 9, onbadhu: 9, tommidi: 9,
  das: 10, ten: 10, hattu: 10, paththu: 10, padi: 10,
  bees: 20, twenty: 20, ippattu: 20, iruvadhu: 20, iravai: 20,
  tees: 30, thirty: 30, muvattu: 30, muppadhu: 30, muppai: 30,
  chaalis: 40, forty: 40, nalavattu: 40, naarpadhu: 40, nalabhai: 40,
  pachaas: 50, pachas: 50, fifty: 50, aivattu: 50, aimbadhu: 50, yaabhai: 50,
  saath: 60, sixty: 60,
  sattar: 70, seventy: 70,
  assi: 80, eighty: 80,
  nabbe: 90, ninety: 90,
  sau: 100, hundred: 100, nooru: 100,
  half: 0.5, aadha: 0.5, adha: 0.5, ardha: 0.5
};

const UNIT_MAP = {
  kilo: 'kg', kg: 'kg', kgs: 'kg', kilogram: 'kg', kilograms: 'kg',
  packet: 'packet', packets: 'packet', pkt: 'packet', pkts: 'packet',
  litre: 'L', liter: 'L', ltr: 'L', liters: 'L', litres: 'L',
  piece: 'pcs', pieces: 'pcs', pc: 'pcs', pcs: 'pcs', nag: 'pcs',
  bottle: 'bottle', bottles: 'bottle',
  dozen: 'dozen', darjan: 'dozen',
  bag: 'bag', bags: 'bag', bori: 'bag',
  gram: 'g', grams: 'g', gm: 'g', gms: 'g'
};

const STOP_WORDS = new Set([
  'at', 'of', 'for', 'and', 'aur', 'ka', 'ki', 'ke', 'ko', 'ne', 'se', 'me', 'mein', 'ge', 'ku', 'oda',
  'rupees', 'rupee', 'rs', 'inr', 'paid', 'pay', 'diya', 'diye', 'de', 'deta', 'kotta', 'kotte',
  'kodutha', 'koduthen', 'iccharu', 'icchanu', 'cash', 'upi', 'gpay', 'phonepe', 'paytm', 'online',
  'baaki', 'baki', 'udhaar', 'udhar', 'kadan', 'appu', 'credit', 'balance', 'rest', 'remaining',
  'total', 'kul', 'bill', 'hisaab', 'hisab', 'summary', 'kanakku', 'lekka', 'kitna', 'eshtu', 'evlo', 'entha',
  'hai', 'ide', 'irukku', 'undi', 'aaj', 'today', 'ivattu', 'inniku', 'ee', 'roju', 'batao', 'bolo', 'heli', 'sollu', 'cheppu'
]);

function normalizeNumberWords(text) {
  return text
    .split(/\s+/)
    .map((tok) => {
      const clean = tok.toLowerCase().replace(/[.,!?]/g, '');
      return Object.prototype.hasOwnProperty.call(NUMBER_WORDS, clean)
        ? String(NUMBER_WORDS[clean])
        : tok;
    })
    .join(' ');
}

function titleCase(str) {
  return str
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function detectCustomer(normalizedText, ledger) {
  const lower = normalizedText.toLowerCase();

  for (const cust of ledger.customers) {
    const cname = cust.name.toLowerCase();
    const regex = new RegExp(`\\b${cname.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (regex.test(lower)) {
      return { customer: cust, name: cust.name, isExisting: true };
    }
  }

  const tokens = normalizedText
    .replace(/[,?!.]/g, ' ')
    .trim()
    .split(/\s+/);

  if (tokens.length > 0) {
    const first = tokens[0].toLowerCase();
    if (
      first.length >= 2 &&
      !/^\d+(\.\d+)?$/.test(first) &&
      !STOP_WORDS.has(first) &&
      !UNIT_MAP[first]
    ) {
      return { customer: null, name: titleCase(tokens[0]), isExisting: false };
    }
  }

  return { customer: null, name: '', isExisting: false };
}

function buildSpokenReply(lang, key, vars = {}) {
  const templates = {
    'hi-IN': {
      ADD_TRANSACTION: `${vars.customer || 'Customer'} ke liye ₹${vars.total} ka bill, ₹${vars.paid} ${vars.mode} jama, ₹${vars.udhaar} baaki. Confirm karein?`,
      CHECK_BALANCE: vars.found
        ? `${vars.customer} ka kul baaki ₹${vars.balance} hai.`
        : `${vars.customer || 'Is customer'} ka koi baaki hisaab nahi mila.`,
      RECORD_PAYMENT: `${vars.customer} se ₹${vars.paid} ${vars.mode} jama. Naya baaki ₹${vars.newBalance} hai. Confirm karein?`,
      DAY_SUMMARY: `Aaj ki kul bikri ₹${vars.totalSales}. Cash ₹${vars.cashCollected}, UPI ₹${vars.upiCollected}, aur naya udhaar ₹${vars.newUdhaar} hai.`,
      UNCLEAR: `Maaf kijiye, awaaz saaf nahi aayi. Kripya customer ka naam aur rakam dobara bolein ya neeche edit karein.`,
      CONFLICT: `Dhyan dein: items ka jod ₹${vars.itemsTotal} hai par total ₹${vars.statedTotal} bataya gaya. Kripya check karke confirm karein.`
    },
    'kn-IN': {
      ADD_TRANSACTION: `${vars.customer || 'Customer'} ge ₹${vars.total} bill, ₹${vars.paid} ${vars.mode} jama, ₹${vars.udhaar} baaki. Confirm maadbeka?`,
      CHECK_BALANCE: vars.found
        ? `${vars.customer} avara baaki ₹${vars.balance} ide.`
        : `${vars.customer || 'Ee customer'} avara yaavude baaki illa.`,
      RECORD_PAYMENT: `${vars.customer} inda ₹${vars.paid} ${vars.mode} jama. Hosa baaki ₹${vars.newBalance}. Confirm maadi.`,
      DAY_SUMMARY: `Ivattina ottu maarata ₹${vars.totalSales}. Cash ₹${vars.cashCollected}, UPI ₹${vars.upiCollected}, hosa udhaar ₹${vars.newUdhaar}.`,
      UNCLEAR: `Kshamisi, maatu spashtavaagi kelisalilla. Dayavittu customer hesaru mattu hana matte heli.`,
      CONFLICT: `Gamanisi: items mottavu ₹${vars.itemsTotal} aagide, aadare total ₹${vars.statedTotal} endu heliddiri. Dayavittu check maadi.`
    },
    'ta-IN': {
      ADD_TRANSACTION: `${vars.customer || 'Customer'} ku ₹${vars.total} bill, ₹${vars.paid} ${vars.mode} varavu, ₹${vars.udhaar} baaki. Confirm pannalama?`,
      CHECK_BALANCE: vars.found
        ? `${vars.customer} oda baaki ₹${vars.balance} irukku.`
        : `${vars.customer || 'Indha customer'} ku baaki illai.`,
      RECORD_PAYMENT: `${vars.customer} kitta irundhu ₹${vars.paid} ${vars.mode} varavu. Pudhu baaki ₹${vars.newBalance}. Confirm pannunga.`,
      DAY_SUMMARY: `Innikku motha virpanai ₹${vars.totalSales}. Cash ₹${vars.cashCollected}, UPI ₹${vars.upiCollected}, pudhu kadan ₹${vars.newUdhaar}.`,
      UNCLEAR: `Mannikkavum, kural thelivaaga kekkavillai. Thayavu seidhu peyar matrum thogaiyai meendum sollungal.`,
      CONFLICT: `Gavanikkavum: porutkal kootal ₹${vars.itemsTotal}, aanal total ₹${vars.statedTotal} endru ulladhu. Sari paarthu confirm seiyungal.`
    },
    'te-IN': {
      ADD_TRANSACTION: `${vars.customer || 'Customer'} ki ₹${vars.total} bill, ₹${vars.paid} ${vars.mode} chellimpu, ₹${vars.udhaar} baaki. Confirm cheyyamantara?`,
      CHECK_BALANCE: vars.found
        ? `${vars.customer} gaari baaki ₹${vars.balance} undi.`
        : `${vars.customer || 'Ee customer'} ki baaki ledu.`,
      RECORD_PAYMENT: `${vars.customer} nundi ₹${vars.paid} ${vars.mode} vachindi. Kotha baaki ₹${vars.newBalance}. Confirm cheyyandi.`,
      DAY_SUMMARY: `Ee roju motham ammakam ₹${vars.totalSales}. Cash ₹${vars.cashCollected}, UPI ₹${vars.upiCollected}, kotha appu ₹${vars.newUdhaar}.`,
      UNCLEAR: `Kshaminchandi, maata sarigga vinapadaledu. Dayachesi peru mariyu dabbu malli cheppandi.`,
      CONFLICT: `Gamaninchandi: items motham ₹${vars.itemsTotal}, kaani total ₹${vars.statedTotal} ani chepparu. Dayachesi sari choodandi.`
    },
    'en-IN': {
      ADD_TRANSACTION: `For ${vars.customer || 'Customer'}: total ₹${vars.total}, paid ₹${vars.paid} via ${vars.mode}, pending udhaar ₹${vars.udhaar}. Please confirm.`,
      CHECK_BALANCE: vars.found
        ? `${vars.customer} has a pending balance of ₹${vars.balance}.`
        : `No pending balance found for ${vars.customer || 'this customer'}.`,
      RECORD_PAYMENT: `Received ₹${vars.paid} via ${vars.mode} from ${vars.customer}. Updated balance is ₹${vars.newBalance}. Please confirm.`,
      DAY_SUMMARY: `Today's total sales are ₹${vars.totalSales}. Cash ₹${vars.cashCollected}, UPI ₹${vars.upiCollected}, and new udhaar ₹${vars.newUdhaar}.`,
      UNCLEAR: `Sorry, that wasn't clear due to noise or missing details. Please edit the highlighted fields or speak again.`,
      CONFLICT: `Mismatch detected: items add up to ₹${vars.itemsTotal}, but stated total is ₹${vars.statedTotal}. Please verify before saving.`
    }
  };

  const langPack = templates[lang] || templates['en-IN'];
  return langPack[key] || templates['en-IN'][key] || '';
}

function buildDraftReminderMessage(customerName, shopName, balance, language) {
  const bal = Number(balance) || 0;
  const drafts = {
    'hi-IN': `Namaste ${customerName} ji, ${shopName} se yaad dilana tha ki aapka ₹${bal} udhaar baaki hai. Suvidha anusar UPI ya Cash se jama kar dein. Dhanyavaad!`,
    'kn-IN': `Namaskara ${customerName} avare, ${shopName} inda nimma ₹${bal} baaki ide. Dayavittu UPI athava Cash mulaka jama maadi. Dhanyavadagalu!`,
    'ta-IN': `Vanakkam ${customerName}, ${shopName}-il ungal ₹${bal} baaki ulladhu. Thayavu seidhu UPI alladhu Cash moolam seluthavum. Nandri!`,
    'te-IN': `Namaskaram ${customerName} gaaru, ${shopName} lo mee ₹${bal} baaki undi. Dayachesi UPI leda Cash dwaara chellinchandi. Dhanyavaadalu!`,
    'en-IN': `Hello ${customerName}, gentle reminder from ${shopName}: your pending khata balance is ₹${bal}. You may pay via UPI or Cash at your convenience. Thank you!`
  };
  return drafts[language] || drafts['en-IN'];
}

function parseVoiceCommand(rawTranscript, language = 'kn-IN', confidence = 0.95) {
  const ledger = readLedger();
  const trimmed = (rawTranscript || '').trim();
  const uncertainFields = [];
  const warnings = [];

  if (!trimmed || trimmed.length < 3 || /^[^a-zA-Z0-9\u0900-\u0D7F]+$/.test(trimmed)) {
    return {
      intent: 'UNCLEAR',
      confidence: 0.1,
      rawTranscript: trimmed,
      language,
      uncertainFields: ['transcript'],
      warnings: ['No clear speech detected. Tap Retry, choose a sample phrase, or type below.'],
      spokenReply: buildSpokenReply(language, 'UNCLEAR')
    };
  }

  const normalized = normalizeNumberWords(trimmed);
  const lower = normalized.toLowerCase();
  const isLowConfidence = typeof confidence === 'number' && confidence < 0.55;

  // DAY_SUMMARY intent
  if (
    /\b(hisaab|hisab|summary|kanakku|lekka|aaj ka|today|ivattu|inniku|ee roju|end of day|eod)\b/i.test(lower) &&
    !/\b(kilo|kg|packet|tomato|onion|rice|milk|sugar|dal|tea|biscuit|akki|arisi|biyyam)\b/i.test(lower)
  ) {
    const summary = computeSummary(ledger);
    return {
      intent: 'DAY_SUMMARY',
      confidence: isLowConfidence ? confidence : 0.95,
      rawTranscript: trimmed,
      language,
      summary,
      uncertainFields: [],
      warnings: [],
      spokenReply: buildSpokenReply(language, 'DAY_SUMMARY', summary)
    };
  }

  const detected = detectCustomer(normalized, ledger);

  // CHECK_BALANCE intent
  if (
    /\b(kitna|eshtu|evlo|entha|balance|baaki hai|baki hai|baaki ide|baaki irukku|baaki undi|how much|due|pending)\b/i.test(lower) &&
    !/\b(diya|paid|pay|kotta|kotte|kodutha|koduthen|iccharu|icchanu|kilo|kg|packet|at|@)\b/i.test(lower)
  ) {
    const foundCust = detected.customer;
    const balance = foundCust ? Number(foundCust.balance) || 0 : 0;
    if (!detected.name) {
      uncertainFields.push('customerName');
      warnings.push('Could not identify customer name for balance lookup.');
    }
    return {
      intent: 'CHECK_BALANCE',
      confidence: detected.name ? 0.93 : 0.45,
      rawTranscript: trimmed,
      language,
      customerId: foundCust ? foundCust.id : null,
      customerName: detected.name,
      balance,
      found: Boolean(foundCust),
      uncertainFields,
      warnings,
      spokenReply: buildSpokenReply(language, 'CHECK_BALANCE', {
        customer: detected.name,
        balance,
        found: Boolean(foundCust)
      })
    };
  }

  // Payment mode detection
  let paymentMode = 'CASH';
  if (/\b(upi|gpay|google pay|phonepe|paytm|online|qr|scan)\b/i.test(lower)) {
    paymentMode = 'UPI';
  } else if (/\b(cash|nakad|rokda)\b/i.test(lower)) {
    paymentMode = 'CASH';
  } else if (/\b(udhaar|udhar|kadan|appu|credit|khata)\b/i.test(lower) && !/\b(paid|diya|kotta|kotte|kodutha|iccharu)\b/i.test(lower)) {
    paymentMode = 'UDHAAR';
  }

  // RECORD_PAYMENT intent
  const hasItemUnits = /\b(kilo|kg|kgs|packet|pkt|litre|liter|ltr|piece|pcs|bottle|dozen|bag|gram|gm)\b/i.test(lower);
  const hasPaymentVerb = /\b(diya|diye|paid|pay|received|jama|kotta|kotte|kodutha|koduthen|iccharu|icchanu|settled|settle)\b/i.test(lower);
  const hasAtRate = /\b(at|@|per)\s*\d+/i.test(lower);

  if (hasPaymentVerb && !hasItemUnits && !hasAtRate) {
    const nums = lower.match(/\d+(?:\.\d+)?/g) || [];
    const paidAmount = nums.length > 0 ? Number(nums[0]) : 0;
    const currentBalance = detected.customer ? Number(detected.customer.balance) || 0 : 0;
    const newBalance = Math.max(0, currentBalance - paidAmount);

    if (!detected.name) uncertainFields.push('customerName');
    if (!paidAmount || paidAmount <= 0) uncertainFields.push('paid');
    if (isLowConfidence) warnings.push('Low speech recognition confidence; please verify amount and name.');

    return {
      intent: 'RECORD_PAYMENT',
      confidence: uncertainFields.length === 0 && !isLowConfidence ? 0.94 : 0.55,
      rawTranscript: trimmed,
      language,
      customerId: detected.customer ? detected.customer.id : null,
      customerName: detected.name,
      paid: paidAmount,
      paymentMode: paymentMode === 'UDHAAR' ? 'CASH' : paymentMode,
      previousBalance: currentBalance,
      newBalance,
      uncertainFields,
      warnings,
      spokenReply: buildSpokenReply(language, 'RECORD_PAYMENT', {
        customer: detected.name || 'Customer',
        paid: paidAmount,
        mode: paymentMode === 'UDHAAR' ? 'CASH' : paymentMode,
        newBalance
      })
    };
  }

  // ADD_TRANSACTION parsing:
  // Supports both "2 kilo tomato at 40" (rate=40, amount=80) and "2 kilo rice 120" (total=120, rate=60)
  const items = [];
  const itemRegex = /(\d+(?:\.\d+)?)\s*(kilo|kg|kgs|kilogram|packet|packets|pkt|litre|liter|ltr|piece|pieces|pc|pcs|bottle|dozen|bag|gram|grams|gm)?\s+([a-zA-Z\u0900-\u0D7F]+(?:\s+[a-zA-Z\u0900-\u0D7F]+)?)\s*(at|@|per|rs|rupees|ka|ki|for)?\s*(\d+(?:\.\d+)?)/gi;

  let match;
  while ((match = itemRegex.exec(normalized)) !== null) {
    const qty = Number(match[1]);
    const rawUnit = match[2] ? match[2].toLowerCase() : 'pcs';
    const unit = UNIT_MAP[rawUnit] || rawUnit;
    let itemName = match[3].trim();
    const connector = match[4] ? match[4].toLowerCase() : '';
    const numVal = Number(match[5]);

    const itemWords = itemName.toLowerCase().split(/\s+/);
    if (itemWords.every((w) => STOP_WORDS.has(w))) continue;
    itemName = itemWords.filter((w) => !STOP_WORDS.has(w)).join(' ');
    if (!itemName) continue;

    const isUnitRate = connector === 'at' || connector === '@' || connector === 'per';
    const amount = isUnitRate ? Math.round(qty * numVal * 100) / 100 : numVal;
    const rate = isUnitRate ? numVal : Math.round((numVal / Math.max(1, qty)) * 100) / 100;

    items.push({
      name: titleCase(itemName),
      qty,
      unit,
      rate,
      amount
    });
  }

  let itemsTotal = items.reduce((sum, it) => sum + it.amount, 0);

  let statedTotal = null;
  const statedTotalMatch = lower.match(/(?:total|bill|kul)\s*(?:rs|rupees|₹)?\s*(\d+(?:\.\d+)?)/i);
  if (statedTotalMatch) {
    statedTotal = Number(statedTotalMatch[1]);
  }

  if (items.length === 0) {
    const allNums = (lower.match(/\d+(?:\.\d+)?/g) || []).map(Number);
    if (allNums.length > 0) {
      itemsTotal = allNums[0];
      items.push({
        name: 'General Items',
        qty: 1,
        unit: 'lot',
        rate: itemsTotal,
        amount: itemsTotal
      });
      uncertainFields.push('items');
      warnings.push('Could not separate individual item quantities; please review items.');
    }
  }

  // Detect paid amount: "50 cash paid", "50 UPI", "50 cash diya", "paid 50"
  let paid = 0;
  const paidBeforeMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:rs|rupees|₹)?\s*(?:cash|upi|gpay|phonepe|paytm|paid|diya|jama|kotta|kotte|kodutha|iccharu)/i);
  const paidAfterMatch = lower.match(/(?:paid|diya|jama|cash|upi)\s*(?:rs|rupees|₹)?\s*(\d+(?:\.\d+)?)/i);

  if (paidBeforeMatch) {
    paid = Number(paidBeforeMatch[1]);
  } else if (paidAfterMatch) {
    paid = Number(paidAfterMatch[1]);
  } else if (paymentMode !== 'UDHAAR' && !/\b(baaki|baki|udhaar|udhar|rest)\b/i.test(lower)) {
    if (/\b(cash|upi|gpay|phonepe|paytm|paid)\b/i.test(lower)) {
      paid = itemsTotal;
    }
  }

  let total = itemsTotal;
  if (statedTotal !== null && itemsTotal > 0 && Math.abs(statedTotal - itemsTotal) > 0.01) {
    total = statedTotal;
    uncertainFields.push('total');
    warnings.push(`Items sum to ₹${itemsTotal}, but stated total was ₹${statedTotal}. Highlighted for your review.`);
  }

  if (paid > total && total > 0) {
    uncertainFields.push('paid');
    warnings.push(`Paid amount (₹${paid}) is higher than total (₹${total}). Please verify.`);
  }

  const udhaar = Math.max(0, Math.round((total - paid) * 100) / 100);
  if (paid === 0 && udhaar > 0) {
    paymentMode = 'UDHAAR';
  }

  if (!detected.name) {
    uncertainFields.push('customerName');
    warnings.push('Customer name not clearly detected.');
  }

  if (total <= 0) {
    return {
      intent: 'UNCLEAR',
      confidence: 0.25,
      rawTranscript: trimmed,
      language,
      uncertainFields: ['transcript', 'total'],
      warnings: ['Could not extract item prices or total amount. Please edit or speak again.'],
      spokenReply: buildSpokenReply(language, 'UNCLEAR')
    };
  }

  if (isLowConfidence) {
    warnings.push('Speech confidence was low (noisy environment). Please verify highlighted fields.');
    if (!uncertainFields.includes('total')) uncertainFields.push('total');
  }

  const hasConflict = uncertainFields.includes('total') && statedTotal !== null;
  const spokenReply = hasConflict
    ? buildSpokenReply(language, 'CONFLICT', { itemsTotal, statedTotal })
    : buildSpokenReply(language, 'ADD_TRANSACTION', {
        customer: detected.name || 'Customer',
        total,
        paid,
        mode: paymentMode,
        udhaar
      });

  return {
    intent: 'ADD_TRANSACTION',
    confidence: uncertainFields.length === 0 && !isLowConfidence ? 0.94 : 0.6,
    rawTranscript: trimmed,
    language,
    customerId: detected.customer ? detected.customer.id : null,
    customerName: detected.name,
    items,
    total,
    paid,
    udhaar,
    paymentMode,
    uncertainFields,
    warnings,
    spokenReply
  };
}

// ---------------------------------------------------------------------------
// API Routes
// ---------------------------------------------------------------------------

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'KhataBol',
    mode: 'local-persistent',
    port: PORT,
    hasExternalSpeechKey: Boolean(process.env.OPENAI_API_KEY || process.env.GOOGLE_CLOUD_SPEECH_KEY),
    timestamp: new Date().toISOString()
  });
});

app.get('/api/ledger', (req, res) => {
  const ledger = readLedger();
  const summary = computeSummary(ledger);
  res.json({
    ...ledger,
    summary
  });
});

app.post('/api/parse', (req, res) => {
  const { transcript, language, confidence } = req.body || {};
  const result = parseVoiceCommand(transcript, language || 'kn-IN', confidence);
  res.json(result);
});

app.post('/api/transactions', (req, res) => {
  const {
    type = 'SALE',
    customerName,
    items = [],
    total = 0,
    paid = 0,
    paymentMode = 'CASH',
    rawTranscript = '',
    language = 'kn-IN'
  } = req.body || {};

  const cleanName = titleCase(customerName || '');
  if (!cleanName) {
    return res.status(400).json({ error: 'Customer name is required.' });
  }

  const numTotal = Math.max(0, Number(total) || 0);
  const numPaid = Math.max(0, Number(paid) || 0);

  if (type === 'SALE' && numTotal <= 0) {
    return res.status(400).json({ error: 'Total amount must be greater than 0.' });
  }
  if (type === 'PAYMENT' && numPaid <= 0) {
    return res.status(400).json({ error: 'Payment amount must be greater than 0.' });
  }

  const ledger = readLedger();
  const now = new Date().toISOString();

  let customer = ledger.customers.find(
    (c) => c.name.toLowerCase() === cleanName.toLowerCase()
  );

  if (!customer) {
    customer = {
      id: `cust_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      phone: '',
      balance: 0,
      lastActivity: now
    };
    ledger.customers.push(customer);
  }

  let udhaarDelta = 0;
  if (type === 'SALE') {
    udhaarDelta = Math.max(0, Math.round((numTotal - numPaid) * 100) / 100);
    customer.balance = Math.round((Number(customer.balance) + udhaarDelta) * 100) / 100;
  } else if (type === 'PAYMENT') {
    customer.balance = Math.max(0, Math.round((Number(customer.balance) - numPaid) * 100) / 100);
  }
  customer.lastActivity = now;

  const tx = {
    id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    customerId: customer.id,
    customerName: customer.name,
    items: Array.isArray(items) ? items : [],
    total: type === 'SALE' ? numTotal : numPaid,
    paid: numPaid,
    udhaar: type === 'SALE' ? udhaarDelta : 0,
    paymentMode: paymentMode || 'CASH',
    rawTranscript,
    language,
    timestamp: now
  };

  ledger.transactions.unshift(tx);
  writeLedger(ledger);

  const summary = computeSummary(ledger);
  res.status(201).json({
    transaction: tx,
    customer,
    ledger: {
      ...ledger,
      summary
    }
  });
});

app.post('/api/customers/:id/remind', (req, res) => {
  const { id } = req.params;
  const { language = 'kn-IN', customerName, balance } = req.body || {};
  const ledger = readLedger();
  const customer = ledger.customers.find(
    (c) => c.id === id || c.name.toLowerCase() === String(id).toLowerCase()
  );

  const targetName = customer ? customer.name : customerName || 'Customer';
  const targetBal = customer ? Number(customer.balance) || 0 : Number(balance) || 0;

  res.json({
    customerId: customer ? customer.id : id,
    customerName: targetName,
    balance: targetBal,
    draftMessage: buildDraftReminderMessage(targetName, ledger.shopName, targetBal, language),
    note: 'Preview only — never sent externally without your explicit action.'
  });
});

// CSV Backup Export
app.get('/api/export/csv', (req, res) => {
  const ledger = readLedger();
  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const header = ['ID', 'Timestamp', 'Type', 'Customer', 'Items', 'Total (INR)', 'Paid (INR)', 'Udhaar (INR)', 'Mode', 'Language'];
  const rows = ledger.transactions.map((tx) => {
    const itemDesc =
      tx.type === 'PAYMENT'
        ? 'Udhaar Repayment'
        : (tx.items || []).map((i) => `${i.qty} ${i.unit} ${i.name}`).join('; ');
    return [
      tx.id,
      tx.timestamp,
      tx.type,
      tx.customerName,
      itemDesc,
      tx.total,
      tx.paid,
      tx.udhaar,
      tx.paymentMode,
      tx.language
    ].map(escapeCsv).join(',');
  });

  const csvContent = [header.join(','), ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="khatabol-ledger.csv"');
  res.send(csvContent);
});

// JSON Backup Export
app.get('/api/export/json', (req, res) => {
  const ledger = readLedger();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="khatabol-backup.json"');
  res.send(JSON.stringify(ledger, null, 2));
});

// Reset to Clean Sample Demo Data
app.post('/api/reset-demo', (req, res) => {
  const fresh = buildSeedLedger();
  writeLedger(fresh);
  res.json({
    message: 'Demo data reset cleanly.',
    ledger: {
      ...fresh,
      summary: computeSummary(fresh)
    }
  });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

ensureStorage();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`KhataBol server running on http://localhost:${PORT}`);
  console.log(`Local persistent ledger: ${DATA_FILE}`);
});
