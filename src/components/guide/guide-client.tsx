'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Download,
  FileClock,
  LockKeyhole,
  PlusSquare,
  ReceiptText,
  Search,
  Settings,
  Share,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Truck,
  UserCheck,
  WalletCards,
} from 'lucide-react';

type Props = {
  locale: 'en' | 'mm';
  role: 'OWNER' | 'STAFF';
  branchName: string;
};

type GuideTab = 'staff' | 'admin' | 'rules' | 'pwa';

type Section = {
  id: string;
  title: string;
  badge: string;
  summary: string;
  href?: string;
  hrefLabel?: string;
  ownerOnly?: boolean;
  steps: string[];
  tip?: string;
};

const uiCopy = {
  en: {
    eyebrow: 'Documentation & Handbook',
    title: 'User Guide',
    subtitle:
      'Step-by-step workflows for Staff and Admin, accounting & stock logic, and mobile PWA setup.',
    searchPlaceholder: 'Search guide topics (e.g. COD, restock, split, iPhone, closing)…',
    tabs: {
      staff: 'Staff Guide',
      admin: 'Admin / Owner Guide',
      rules: 'Permissions & Safety',
      pwa: 'iOS & Android App',
    },
    yourRole: 'Signed in as',
    owner: 'Owner / Admin',
    staff: 'Staff',
    openPage: 'Open page',
    ownerOnlyTag: 'Owner only',
    tipLabel: 'Pro tip',
    noMatches: 'No guide sections match your search. Try another keyword.',
    statusLegendTitle: 'Color & Status Meaning',
    statusSafe: 'Safe / Healthy / Paid',
    statusSafeDesc: 'In stock (3+ pcs), Paid in full, Delivered, or positive balance.',
    statusWarn: 'Warning / Attention',
    statusWarnDesc: 'Low stock (1–2 pcs), Partial payment, Pending shipment, or Exchange.',
    statusDanger: 'Danger / Action Needed',
    statusDangerDesc: 'Out of stock (0 pcs), Unpaid balance due, Delete confirmation, or Refund/Loss.',
    matrixTitle: 'Staff vs Owner Permissions Matrix',
    featureCol: 'Feature / Module',
    staffCol: 'Staff',
    ownerCol: 'Owner / Admin',
    guardTitle: 'Built-in Accounting & Data Protection',
    pwaHeroTitle: 'Install Get On on iPhone (iOS) & Android',
    pwaHeroSubtitle:
      'Get On Fashion works as a full-screen Progressive Web App (PWA) with our gold logo on your home screen—no App Store download required.',
    iosTitle: 'iPhone & iPad (Safari)',
    iosSteps: [
      'Open the Get On website in Safari (important: iOS requires Safari, not Chrome, to add Home Screen apps).',
      'Tap the Share button (square with upward arrow) at the bottom toolbar of Safari.',
      'Scroll down the share sheet and tap "Add to Home Screen".',
      'Confirm the app name ("Get On") and tap "Add" in the top-right corner.',
      'Launch Get On directly from your Home Screen for a native, full-screen experience.',
    ],
    iosNote:
      'Tip: Keep your login saved in iCloud Keychain or Face ID so signing in takes one tap.',
    androidTitle: 'Android (Chrome / Edge)',
    androidSteps: [
      'Open the Get On website in Google Chrome on your Android phone.',
      'Tap "Install now" on the bottom prompt banner—or open Chrome’s ⋮ menu in the top-right.',
      'Tap "Install app" or "Add to Home screen" and confirm.',
      'The Get On Fashion icon appears on your Home Screen and App Drawer.',
    ],
    androidNote:
      'Tip: Long-press the Get On app icon on Android for quick shortcuts straight to POS Sales or Stock.',
  },
  mm: {
    eyebrow: 'လမ်းညွှန်နှင့် စနစ်မှတ်တမ်း',
    title: 'အသုံးပြုနည်း လမ်းညွှန်',
    subtitle:
      'ဝန်ထမ်းနှင့် ပိုင်ရှင်အတွက် အဆင့်ဆင့် အသုံးပြုနည်း၊ စတော့/စာရင်းတွက်ချက်ပုံနှင့် ဖုန်း PWA ထည့်သွင်းနည်း။',
    searchPlaceholder: 'လမ်းညွှန်အကြောင်းအရာ ရှာရန် (ဥပမာ COD၊ စတော့၊ iPhone၊ စာရင်းပိတ်)…',
    tabs: {
      staff: 'ဝန်ထမ်း လမ်းညွှန်',
      admin: 'ပိုင်ရှင် / Admin လမ်းညွှန်',
      rules: 'ခွင့်ပြုချက်နှင့် လုံခြုံရေး',
      pwa: 'iOS နှင့် Android အက်ပ်',
    },
    yourRole: 'လက်ရှိအကောင့်',
    owner: 'ပိုင်ရှင် / Admin',
    staff: 'ဝန်ထမ်း',
    openPage: 'စာမျက်နှာဖွင့်မည်',
    ownerOnlyTag: 'ပိုင်ရှင်သာ',
    tipLabel: 'အကြံပြုချက်',
    noMatches: 'ရှာဖွေမှုနှင့် ကိုက်ညီသော လမ်းညွှန် မတွေ့ပါ။ အခြားစကားလုံးဖြင့် ရှာကြည့်ပါ။',
    statusLegendTitle: 'အရောင်နှင့် အခြေအနေ အဓိပ္ပာယ်',
    statusSafe: 'အစိမ်း — စိတ်ချရ / ပေးချေပြီး',
    statusSafeDesc: 'စတော့လုံလောက် (၃ ခုနှင့်အထက်)၊ ငွေအပြည့်ပေးပြီး၊ ပို့ဆောင်ပြီး သို့မဟုတ် လက်ကျန်ကောင်း။',
    statusWarn: 'လိမ္မော် — သတိပြုရန်',
    statusWarnDesc: 'စတော့နည်း (၁–၂ ခု)၊ တစ်စိတ်တစ်ပိုင်းပေးပြီး၊ ပို့ရန်ကျန် သို့မဟုတ် ပြန်လဲ။',
    statusDanger: 'အနီ — အရေးကြီး / သတိထားရန်',
    statusDangerDesc: 'စတော့ကုန် (၀ ခု)၊ ကြွေးကျန်ရှိ၊ အပြီးဖျက်ရန်အတည်ပြုချက် သို့မဟုတ် ငွေပြန်အမ်း။',
    matrixTitle: 'ဝန်ထမ်းနှင့် ပိုင်ရှင် ခွင့်ပြုချက် ဇယား',
    featureCol: 'လုပ်ဆောင်ချက် / စာမျက်နှာ',
    staffCol: 'ဝန်ထမ်း',
    ownerCol: 'ပိုင်ရှင် / Admin',
    guardTitle: 'စာရင်းနှင့် ဒေတာ လုံခြုံရေး စည်းမျဉ်းများ',
    pwaHeroTitle: 'iPhone (iOS) နှင့် Android တွင် Get On အက်ပ် ထည့်သွင်းနည်း',
    pwaHeroSubtitle:
      'App Store / Play Store မလိုဘဲ Get On Fashion ကို ဖုန်း Home Screen ပေါ်တွင် အက်ပ်အဖြစ် မျက်နှာပြင်အပြည့် သုံးနိုင်ပါသည်။',
    iosTitle: 'iPhone နှင့် iPad (Safari)',
    iosSteps: [
      'Get On ဝက်ဘ်ဆိုက်ကို Safari ဖြင့် ဖွင့်ပါ (အရေးကြီး: iPhone တွင် Home Screen အက်ပ်ထည့်ရန် Safari ကိုသာ သုံးရပါမည်)။',
      'Safari အောက်ခြေရှိ Share ခလုတ် (အပေါ်မြားပါ လေးထောင့်ပုံ) ကို နှိပ်ပါ။',
      'အောက်သို့ဆွဲချပြီး "Add to Home Screen" ကို ရွေးပါ။',
      'အမည် ("Get On") ကို စစ်ဆေးပြီး ညာဘက်အပေါ်ရှိ "Add" ကို နှိပ်ပါ။',
      'Home Screen ပေါ်မှ Get On အိုင်ကွန်ကို နှိပ်ပြီး အက်ပ်အပြည့်အဝ သုံးနိုင်ပါပြီ။',
    ],
    iosNote:
      'အကြံပြုချက်: Safari Password / Face ID တွင် သိမ်းထားပါက နောက်တစ်ကြိမ် တစ်ချက်တည်းဖြင့် ဝင်နိုင်ပါသည်။',
    androidTitle: 'Android (Chrome / Edge)',
    androidSteps: [
      'Android ဖုန်းတွင် Google Chrome ဖြင့် Get On ဝက်ဘ်ဆိုက်ကို ဖွင့်ပါ။',
      'အောက်ခြေတွင် ပေါ်လာသော "ထည့်သွင်းမည်" ကိုနှိပ်ပါ — သို့မဟုတ် ညာဘက်အပေါ်ရှိ ⋮ မီနူးကို ဖွင့်ပါ။',
      '"Install app" သို့မဟုတ် "Add to Home screen" ကို နှိပ်ပြီး အတည်ပြုပါ။',
      'Get On Fashion အိုင်ကွန်သည် Home Screen ပေါ်တွင် ပေါ်လာပါမည်။',
    ],
    androidNote:
      'အကြံပြုချက်: Android တွင် အိုင်ကွန်ကို ဖိထားပါက POS သို့မဟုတ် Stock သို့ တိုက်ရိုက်ဝင်နိုင်ပါသည်။',
  },
} as const;

function getStaffSections(locale: 'en' | 'mm'): Section[] {
  if (locale === 'mm') {
    return [
      {
        id: 'staff-basics',
        title: '၁။ ဝင်ရောက်ခြင်းနှင့် နေ့စဉ်အခြေခံများ',
        badge: 'အခြေခံ',
        summary: 'အကောင့်ဝင်နည်း၊ ဘာသာစကားပြောင်းနည်းနှင့် ဒေတာအသစ်ပြန်ဆွဲနည်း။',
        steps: [
          'ပိုင်ရှင်ပေးထားသော အီးမေးလ်နှင့် စကားဝှက်ကို ထည့်ပါ။ စကားဝှက်စစ်ရန် မျက်လုံးအိုင်ကွန်ကို နှိပ်နိုင်ပြီး Enter ခလုတ်နှိပ်၍ တိုက်ရိုက်ဝင်နိုင်ပါသည်။',
          'အပေါ်ဘားရှိ "မြန်မာ / EN" ခလုတ်ဖြင့် ဘာသာစကားကို အချိန်မရွေး ပြောင်းနိုင်ပါသည်။',
          'အခြားဝန်ထမ်း သို့မဟုတ် ပိုင်ရှင်က စတော့/အော်ဒါ အသစ်ထည့်ပြီးပါက စာမျက်နှာအပေါ်ရှိ Refresh ခလုတ်ကို နှိပ်၍ နောက်ဆုံးဒေတာ ပြန်ယူနိုင်ပါသည်။',
        ],
        tip: 'ဖုန်းတွင် အောက်ခြေမီနူးဘားဖြင့် POS၊ အော်ဒါ၊ စတော့နှင့် လမ်းညွှန်ကြား လက်မတစ်ချောင်းတည်းဖြင့် လျင်မြန်စွာ ကူးပြောင်းနိုင်ပါသည်။',
      },
      {
        id: 'staff-pos',
        title: '၂။ POS အရောင်းနှင့် ငွေရှင်းခြင်း',
        badge: 'POS',
        summary: 'ဆိုင်တွင်းအရောင်း၊ ခွဲပေးငွေ၊ ကုတ်ဝမ်းဆက်ခွဲရောင်းခြင်းနှင့် ပြေစာထုတ်ခြင်း။',
        href: '/pos',
        hrefLabel: 'POS ဖွင့်မည်',
        steps: [
          'ItemCode စကင်ဖတ်ပါ သို့မဟုတ် အင်္ဂလိပ်/မြန်မာအမည် ရှာပြီး "ထည့်မည်" ကိုနှိပ်၍ လှည်းထဲထည့်ပါ။ (ဖုန်းတွင် အောက်ခြေအနက်ရောင် လှည်းဘားကိုနှိပ်၍ ငွေရှင်းကဏ္ဍသို့ ချက်ချင်းဆင်းနိုင်သည်)',
          'ကုတ်ဝမ်းဆက် (Coat One-Set) ကို အပေါ်/ဘောင်းဘီ ခွဲရောင်းလိုပါက "တစ်စုံခွဲမည်" (Split 1 Set) ကို နှိပ်ပါ — ဝမ်းဆက် -၁ လျော့ပြီး အပေါ် +၁ နှင့် ဘောင်းဘီ +၁ အလိုအလျောက် တိုးပေးပါမည်။',
          'လျှော့ဈေး (Discount) ထည့်နိုင်ပြီး ငွေပေးချေမှုတွင် Cash / KBZPay / AYAPay တစ်ခုတည်း သို့မဟုတ် "+ ခွဲပေးမည်" ဖြင့် နှစ်မျိုးပေါင်းရှင်းနိုင်ပါသည်။',
          'ငွေအပြည့်မပေးသေးသော အကြွေး/အပ်ငွေ အရောင်းဖြစ်ပါက ဝယ်သူအမည်နှင့် ဖုန်းနံပါတ် မဖြစ်မနေ ထည့်ရပါမည်။',
          'နောက်ဝယ်သူကို အရင်ရှင်းပေးရန် လိုပါက "လှည်းကို ခဏထားမည်" (Hold Cart) ဖြင့် သိမ်းထားပြီး ပြန်ဖွင့်နိုင်ပါသည်။',
          'ငွေရှင်းပြီးပါက 80mm ပြေစာထုတ်နိုင်သလို Messenger / Viber ပို့ရန် "ကူးမည်" ကို နှိပ်နိုင်ပါသည်။',
        ],
        tip: 'ဂဏန်းကွက်များတွင် ၀ ကို ဖျက်စရာမလိုဘဲ တိုက်ရိုက်ရိုက်ထည့်ရုံဖြင့် အလိုအလျောက် ပျောက်သွားပါမည်။',
      },
      {
        id: 'staff-orders',
        title: '၃။ အွန်လိုင်း၊ COD အော်ဒါနှင့် ပြန်လဲ/ငွေပြန်',
        badge: 'အော်ဒါ',
        summary: 'ပို့ဆောင်မှုအဆင့်ပြောင်းခြင်း၊ ကြွေးကျန်ကောက်ခံခြင်းနှင့် ပြန်လဲ/ငွေပြန်လုပ်ဆောင်ခြင်း။',
        href: '/orders',
        hrefLabel: 'အော်ဒါများဖွင့်မည်',
        steps: [
          'POS တွင် "အွန်လိုင်း" ကိုရွေးပြီး ဝယ်သူအမည်၊ ဖုန်း၊ လိပ်စာနှင့် ပို့ခထည့်ပါ။ အိမ်အရောက်ငွေချေဖြစ်ပါက COD ကို အမှန်ခြစ်ပါ။',
          'အော်ဒါစာမျက်နှာတွင် ပစ္စည်းထွက်ပါက "ပို့ပြီးဟုမှတ်မည်" (Shipped)၊ ရောက်ရှိပါက "ရောက်ပြီးဟုမှတ်မည်" (Delivered) ကို နှိပ်ပါ။',
          'COD သို့မဟုတ် ကြွေးကျန်ငွေ ရရှိပါက အော်ဒါကိုဖွင့်ပြီး "ငွေလက်ခံမည်" (Record Payment) ဖြင့် Cash / KBZPay / AYAPay ရွေး၍ မှတ်တမ်းတင်ပါ။',
          'ငွေမပေးရသေးသော အွန်လိုင်းအော်ဒါ ပယ်ဖျက်လိုပါက "အော်ဒါပယ်မည်" (Cancel order) ကိုသုံးပါ — စတော့များ အလိုအလျောက် ပြန်ဝင်ပါမည်။',
          'အရွယ်/အရောင် ပြန်လဲလိုပါက သို့မဟုတ် ငွေပြန်အမ်းလိုပါက "ပြန်လဲ / ငွေပြန်" (Exchange / Refund) ကို သုံးပါ။',
        ],
      },
      {
        id: 'staff-stock',
        title: '၄။ စတော့စစ်ဆေးခြင်း',
        badge: 'စတော့',
        summary: 'လက်ကျန်စတော့၊ အရွယ်/အရောင်နှင့် စတော့လှုပ်ရှားမှုမှတ်တမ်း ကြည့်ရှုခြင်း။',
        href: '/stock',
        hrefLabel: 'စတော့ဖွင့်မည်',
        steps: [
          'အမျိုးအစား၊ အရောင်၊ အရွယ် သို့မဟုတ် စတော့အခြေအနေ (လုံလောက် / စတော့နည်း / စတော့ကုန်) ဖြင့် အမြန်စစ်ထုတ်နိုင်ပါသည်။',
          'အစိမ်း = ၃ ခုနှင့်အထက် (လုံလောက်)၊ လိမ္မော် = ၁–၂ ခု (စတော့နည်း)၊ အနီ = ၀ ခု (စတော့ကုန်)။',
          'ပစ္စည်းတစ်ခုချင်းစီ၏ အဝင်/အထွက် မှတ်တမ်းကို ကြည့်ရန် နာရီအိုင်ကွန် (Movement History) ကို နှိပ်ပါ။',
        ],
        tip: 'ဝန်ထမ်းအကောင့်များသည် ရောင်းဈေးနှင့် လက်ကျန်အရေအတွက်ကိုသာ မြင်ရပြီး အရင်းဈေး (Cost) နှင့် စတော့တန်ဖိုးကို ပိုင်ရှင်သာ မြင်နိုင်ပါသည်။',
      },
    ];
  }

  return [
    {
      id: 'staff-basics',
      title: '1. Sign In & Daily Basics',
      badge: 'Basics',
      summary: 'Logging in smoothly, switching EN/MM language, and refreshing live data.',
      steps: [
        'Enter your email and password assigned by the owner. Click the eye icon to verify your password, and press Enter to sign in immediately.',
        'Switch between English (EN) and Burmese (မြန်မာ) any time using the button in the top-right header.',
        'Use the Refresh button on POS, Orders, or Stock whenever another teammate or the owner updates inventory.',
      ],
      tip: 'On mobile, use the bottom navigation bar to jump between POS, Orders, Stock, and User Guide with one thumb.',
    },
    {
      id: 'staff-pos',
      title: '2. POS Checkout & Walk-in Sales',
      badge: 'POS',
      summary: 'Scanning items, splitting Coat One-Sets, split payments, held carts, and receipts.',
      href: '/pos',
      hrefLabel: 'Open POS',
      steps: [
        'Scan an exact ItemCode (and press Enter to auto-add) or search by English/Burmese name, then tap "Add". On mobile, tap the floating Navy Cart bar at the bottom to jump straight to Checkout.',
        'To sell a Coat One-Set separately, tap "Split 1 Set"—it deducts 1 set and adds +1 Top and +1 Pant automatically at the same size/color.',
        'Apply Discounts if needed, and choose Cash, KBZPay, AYAPay, or tap "+ Split payment" to combine multiple methods on one invoice.',
        'If a walk-in customer pays partially or on credit (balance due > 0), enter their Name and Phone so it tracks cleanly in Receivables.',
        'Need to pause for the next customer? Tap "Hold Cart" to park the cart locally and resume it later without losing items.',
        'After checkout, print the 80mm receipt (with logo) or tap "Copy for Messenger / Viber" to paste a formatted invoice into chat.',
      ],
      tip: 'Numeric boxes automatically clear the leading 0 when you focus or type—no need to backspace first.',
    },
    {
      id: 'staff-orders',
      title: '3. Online / COD Orders, Payments & Returns',
      badge: 'Orders',
      summary: 'Dispatching parcels, collecting COD/credit balances, cancellations, and exchanges.',
      href: '/orders',
      hrefLabel: 'Open Orders',
      steps: [
        'In POS, select "Online", enter Customer Name, Phone, Delivery Address, and Delivery Fee. Tick "COD" if the courier collects cash on delivery.',
        'In Orders, tap an order to update its delivery stage: Pending → Mark shipped → Mark delivered.',
        'When cash or transfer arrives for a COD or credit balance, open the order and tap "Record Payment" to post it into the correct wallet.',
        'To cancel an unpaid online order that was rejected/returned before payment, tap "Cancel order"—items are restored to stock automatically.',
        'For size/color swaps or cash refunds after a sale, tap "Exchange / Refund" and pick the returned and replacement variants.',
      ],
    },
    {
      id: 'staff-stock',
      title: '4. Checking Stock & Movement History',
      badge: 'Stock',
      summary: 'Finding available sizes/colors quickly and checking item movement logs.',
      href: '/stock',
      hrefLabel: 'Open Stock',
      steps: [
        'Filter the Stock List by Category, Color, Size, or Stock Status (Safe 3+, Low 1–2, Out of Stock 0).',
        'Green badges mean safe stock (3+ pcs), Amber means low stock (1–2 pcs), and Red means out of stock (0 pcs).',
        'Tap the clock icon (Movement History) on any SKU to view its recent sales, restocks, splits, and adjustments.',
      ],
      tip: 'Staff accounts only see Sell Prices and quantities—unit Costs and total inventory valuation are strictly private to Owner accounts.',
    },
  ];
}

function getAdminSections(locale: 'en' | 'mm'): Section[] {
  if (locale === 'mm') {
    return [
      {
        id: 'admin-stock',
        title: '၁။ ကုန်ပစ္စည်း၊ မျိုးကွဲနှင့် စတော့ စီမံခန့်ခွဲမှု',
        badge: 'စတော့',
        summary: 'ကုန်ပစ္စည်း + အဖွင့်စတော့ တစ်ခါတည်းထည့်နည်း၊ ၃ မျိုး စတော့ပြင်နည်းနှင့် ဖျက်ခြင်းစည်းမျဉ်း။',
        href: '/stock',
        hrefLabel: 'စတော့ဖွင့်မည်',
        ownerOnly: true,
        steps: [
          '"ကုန်ပစ္စည်းထည့်ရန်" တွင် အင်္ဂလိပ်/မြန်မာအမည်၊ အမျိုးအစား၊ မူလအရင်းဈေးနှင့် ရောင်းဈေးထည့်ပါ။ "မျိုးကွဲများနှင့် အဖွင့်စတော့ တစ်ခါတည်းဖန်တီးမည်" ကို ဖွင့်ထားပါက အရောင်၊ အရွယ်နှင့် အဖွင့်စတော့ကို တစ်ကြိမ်တည်း ဖန်တီးနိုင်ပါသည်။',
          'စတော့ပြင်လိုပါက "စတော့ပြင်ရန်" (Update Stock) တွင် ၃ မျိုး ရွေးနိုင်သည် — (+ စတော့ဖြည့်: အရေအတွက်ပေါင်းပြီး ပျမ်းမျှအရင်းဈေး ပြန်တွက်မည်)၊ (= အတိအကျသတ်မှတ်: စင်ပေါ်ရှိအတိုင်း ပြင်မည်)၊ (− ပျက်စီး: ပျက်စီး/ပျောက်ဆုံး နုတ်မည်)။',
          'အရောင်တဘ်တွင် အရောင်အသစ်ထည့်ခြင်း၊ ပြင်ခြင်းနှင့် မသုံးရသေးသောအရောင် ဖျက်ခြင်းများ ပြုလုပ်နိုင်သည် (STD မူလအရောင်ကို မဖျက်နိုင်ပါ)။',
          'အရောင်း/ဝယ်ယူမှု/ပြန်အမ်းမှု မရှိသေးသော ကုန်ပစ္စည်း သို့မဟုတ် SKU မျိုးကွဲကိုသာ အနီရောင် ဖျက်ခလုတ်ဖြင့် အပြီးဖျက်နိုင်ပါသည်။ မှတ်တမ်းရှိပြီးပါက ပိတ်ထား (Inactive) လိုက်ပါ။',
        ],
        tip: 'Weighted Average Cost ပုံသေနည်း: (လက်ရှိခု × လက်ရှိပျမ်းမျှအရင်း + အသစ်ဝင်ခု × အသစ်အရင်း) ÷ စုစုပေါင်းခု။',
      },
      {
        id: 'admin-suppliers',
        title: '၂။ ပေးသွင်းသူများနှင့် ဝယ်ယူအော်ဒါ (PO)',
        badge: 'ဝယ်ယူမှု',
        summary: 'ပေးသွင်းသူစာရင်း၊ စတော့ဝင် PO ဖန်တီးခြင်းနှင့် ပေးရန်ကျန်ငွေ ရှင်းခြင်း။',
        href: '/owner/suppliers',
        hrefLabel: 'ပေးသွင်းသူများဖွင့်မည်',
        ownerOnly: true,
        steps: [
          'ပေးသွင်းသူများတဘ်တွင် ပေးသွင်းသူအသစ်ထည့်ပါ။ ကတ်ပေါ်တွင် တိုက်ရိုက် ပြင်ရန် (Edit) နှင့် ဖျက်ရန် (Delete — PO မရှိသေးသူသာ) ခလုတ်များ ပါဝင်ပါသည်။',
          '"ဝယ်ယူအော်ဒါအသစ်" (New PO) ဖန်တီးပါက ပစ္စည်းများ စတော့ထဲ အလိုအလျောက်ဝင်ပြီး ပျမ်းမျှအရင်းဈေး ပြန်တွက်ပေးပါမည်။ ကနဦးပေးငွေထည့်ပါက ငွေစာရင်း (Ledger) မှ အလိုအလျောက် နုတ်ပေးပါသည်။',
          'ကျန်ငွေရှင်းလိုပါက PO ကိုဖွင့်ပြီး "ငွေပေးချေမှုမှတ်မည်" ဖြင့် တစ်စိတ်တစ်ပိုင်း သို့မဟုတ် အပြည့် ပေးချေနိုင်ပါသည်။',
        ],
      },
      {
        id: 'admin-finance',
        title: '၃။ ငွေစာရင်း (Ledger) နှင့် ဆိုင်အသုံးစရိတ်',
        badge: 'ဘဏ္ဍာရေး',
        summary: 'KBZPay / AYA Pay / Cash လက်ကျန်၊ အကောင့်ပြောင်းလွှဲခြင်းနှင့် ပိုင်ရှင်ထုတ်ယူငွေ ခွဲခြားခြင်း။',
        href: '/owner/ledger',
        hrefLabel: 'ငွေစာရင်းဖွင့်မည်',
        ownerOnly: true,
        steps: [
          'အရောင်း၊ ကြွေးကျန်ကောက်ခံမှု၊ ငွေပြန်အမ်းမှုနှင့် ပေးသွင်းသူပေးငွေများသည် ငွေစာရင်းထဲသို့ အလိုအလျောက် ဝင်ပါသည်။',
          'လက်ဖြင့်ထည့်ထားသော မှတ်တမ်း (MANUAL) များကို ငွေစာရင်းတွင် တိုက်ရိုက် ပြင်/ဖျက် နိုင်ပြီး လက်ကျန်ငွေ (Running Balance) အားလုံးကို စနစ်က အလိုအလျောက် ပြန်တွက်ပေးပါသည်။',
          'Cash မှ KBZPay သို့ ငွေလွှဲခြင်းကဲ့သို့ အကောင့်အချင်းချင်းပြောင်းရန် "အကောင့်ပြောင်းမည်" (Transfer) ကို သုံးပါ။',
          'ဆိုင်အသုံးစရိတ်စာမျက်နှာတွင် အသုံးစရိတ်များနှင့် အမျိုးအစားများကို ထည့်/ပြင်/ဖျက် နိုင်ပါသည်။ ကိုယ်ပိုင်သုံးငွေအတွက် "ပိုင်ရှင်ထုတ်ယူငွေ" (Owner Drawing) ကို အမှန်ခြစ်ထားပါက ဆိုင်၏ အရှုံးအမြတ် (P&L) မှ ဖယ်ထုတ်တွက်ပေးပါမည်။',
          'မှားယွင်းထည့်မိသော အရောင်းရှိပါက ပိုင်ရှင်အကောင့်ဖြင့် POS ပြေစာ သို့မဟုတ် အော်ဒါအသေးစိတ်ထဲမှ "အရောင်းဖျက်မည်" (Delete Sale) ကိုနှိပ်၍ စတော့နှင့် ငွေစာရင်းလက်ကျန်အားလုံးကို အလိုအလျောက် ပြန်လည်ပြင်ဆင်နိုင်ပါသည်။',
        ],
      },
      {
        id: 'admin-closing',
        title: '၄။ လစဉ်စာရင်းပိတ်ခြင်းနှင့် အစီရင်ခံစာများ',
        badge: 'စာရင်းပိတ်',
        summary: 'လက်ကျန်ငွေတိုက်ဆိုင်စစ်ဆေးခြင်း၊ လစဉ်/နှစ်စဉ် စာရင်းပိတ်ခြင်းနှင့် CSV / A4 ထုတ်ခြင်း။',
        href: '/owner/closing',
        hrefLabel: 'စာရင်းပိတ်ဖွင့်မည်',
        ownerOnly: true,
        steps: [
          'လကုန်တွင် စာရင်းပိတ်စာမျက်နှာ၌ KBZPay၊ AYA Pay နှင့် လက်ထဲရှိ ငွေသားအမှန်ကို စနစ်လက်ကျန်နှင့် တိုက်ဆိုင်စစ်ဆေးပါ။',
          'စစ်ဆေးပြီးပါက လစဉ်စာရင်းပိတ် (Lock Month) ပြုလုပ်ပါ — ပိတ်ပြီးသောလအတွင်း မည်သူမျှ နေ့စွဲနောက်ပြန်ပြင်/ဖျက်၍ မရတော့ပါ။',
          'အစီရင်ခံစာများ (/owner/reports) တွင် လစဉ်အရှုံးအမြတ်၊ အရောင်းအကောင်းဆုံးပစ္စည်း၊ အရွယ်/အရောင် ဝယ်လိုအားနှင့် ရောင်းမထွက်သေးသော စတော့များကို CSV ဒေါင်းလုဒ် သို့မဟုတ် A4 ပရင့်ထုတ်နိုင်ပါသည်။',
        ],
      },
      {
        id: 'admin-settings',
        title: '၅။ ဆက်တင်၊ ဝန်ထမ်းအကောင့်နှင့် စနစ်မှတ်တမ်း',
        badge: 'Admin',
        summary: 'ဆိုင်အချက်အလက်ပြင်ခြင်း၊ ဝန်ထမ်းအကောင့်ဖွင့်/ပိတ်ခြင်းနှင့် Audit Log စစ်ဆေးခြင်း။',
        href: '/owner/settings',
        hrefLabel: 'ဆက်တင်ဖွင့်မည်',
        ownerOnly: true,
        steps: [
          'ဆက်တင်တွင် ဆိုင်အမည်၊ ဖုန်းနှင့် လိပ်စာပြင်ဆင်နိုင်သည် — 80mm ပြေစာနှင့် A4 အစီရင်ခံစာများတွင် ချက်ချင်းပြောင်းလဲပါမည်။',
          'ဝန်ထမ်းအသစ်ထည့်ခြင်း၊ ရာထူးပြောင်းခြင်း သို့မဟုတ် ဝန်ထမ်းဟောင်းအကောင့် ပိတ်ခြင်း (Inactive) ကို ဆက်တင်မှ လုပ်ဆောင်ပါ။',
          'စနစ်မှတ်တမ်းများ (/owner/logs) တွင် အရောင်း၊ စတော့ပြင်ဆင်မှု၊ ငွေစာရင်းနှင့် ဖျက်ခြင်းအားလုံးကို မည်သူက မည်သည့်အချိန်တွင် လုပ်ခဲ့သည်ကို ဖျက်၍မရသော မှတ်တမ်းအဖြစ် စစ်ဆေးနိုင်ပါသည်။',
        ],
      },
    ];
  }

  return [
    {
      id: 'admin-stock',
      title: '1. Products, Variants & Inventory Logic',
      badge: 'Inventory',
      summary: 'All-in-one product creation, 3-mode stock updates, weighted average cost, and safe deletes.',
      href: '/stock',
      hrefLabel: 'Open Stock',
      ownerOnly: true,
      steps: [
        'Click "Add Product" to create a product, generate all Size × Color variants, and post optional Opening Stock in one single step.',
        'Click "Update Stock" on any row for 3 clear modes: "+ Add Stock" (restock & recalculate weighted average cost), "= Set Exact" (shelf audit count fix), or "− Damaged" (write off broken/lost pieces).',
        'In the Colors tab, add new color codes, edit names/hex swatches, or delete unused colors (the default STD color is protected).',
        'Use the red Delete button to permanently remove unused products or SKU variants. Items with sales, POs, or returns are automatically protected—deactivate them instead.',
      ],
      tip: 'Weighted Average Cost formula: (Existing Pcs × Old Avg Cost + New Pcs × New Unit Cost) ÷ Total Pcs.',
    },
    {
      id: 'admin-suppliers',
      title: '2. Suppliers & Purchase Orders (PO)',
      badge: 'Procurement',
      summary: 'Managing vendors, receiving stock via POs, and settling payables.',
      href: '/owner/suppliers',
      hrefLabel: 'Open Suppliers',
      ownerOnly: true,
      steps: [
        'Add suppliers in the Suppliers tab. Use the direct Edit and Delete buttons on any card (suppliers with existing POs cannot be deleted).',
        'Create a "New Purchase Order" to receive multiple variants at once—stock counts and weighted average costs update automatically.',
        'If you enter an Initial Payment on the PO, it posts immediately to the Payment Ledger. Pay remaining balances anytime via "Record Payment".',
      ],
    },
    {
      id: 'admin-finance',
      title: '3. Payment Ledger & Shop Expenses',
      badge: 'Finance',
      summary: 'Wallet tracking (KBZPay / AYA Pay / Cash), transfers, expenses, and owner drawings.',
      href: '/owner/ledger',
      hrefLabel: 'Open Ledger',
      ownerOnly: true,
      steps: [
        'Sales, COD/credit collections, refunds, and supplier payments post automatically to the Payment Ledger.',
        'Manual ledger entries (MANUAL) can be edited or deleted directly; running balances for the affected accounts recalculate chronologically.',
        'Use "Transfer" to move funds between Cash, KBZPay, and AYA Pay without distorting sales or profit.',
        'In Shop Expenses, record/edit/delete expenses and manage categories. Mark personal withdrawals as "Owner drawing" so they are excluded from operating expenses in P&L.',
        'To remove an accidental or test sale without touching the database, open it in POS Recent Sales or Orders and click "Delete Sale" (Owner only)—it restores stock, deletes wallet entries, and recalculates all account balances automatically.',
      ],
    },
    {
      id: 'admin-closing',
      title: '4. Monthly Closing, P&L & Reports',
      badge: 'Accounting',
      summary: 'Reconciling wallets, locking accounting periods, exporting CSVs, and printing A4 statements.',
      href: '/owner/closing',
      hrefLabel: 'Open Closing',
      ownerOnly: true,
      steps: [
        'At month-end, compare actual Cash, KBZPay, and AYA Pay balances against the system balances in Monthly Closing.',
        'Review Net Sales, COGS, Gross Profit, Operating Expenses, and Net Profit (delivery fees and owner drawings are excluded from profit calculations).',
        'Lock the month once verified—locked periods prevent accidental backdated edits, deletions, or postings.',
        'Visit Reports (/owner/reports) for annual trends, product profitability, size/color demand, slow-moving stock, CSV export, and A4 printouts.',
      ],
    },
    {
      id: 'admin-settings',
      title: '5. Store Settings, Staff Accounts & Audit Logs',
      badge: 'Admin',
      summary: 'Branch branding on receipts, managing staff access, and tamper-proof audit trails.',
      href: '/owner/settings',
      hrefLabel: 'Open Settings',
      ownerOnly: true,
      steps: [
        'Update branch name, phone, and address in Settings—these automatically appear on 80mm receipts and printed A4 reports.',
        'Create new Staff accounts or deactivate departing staff in Settings (inactive accounts are immediately blocked from signing in).',
        'Review System Logs (/owner/logs) anytime to audit every sale, adjustment, edit, delete, and closing action with user & timestamp.',
      ],
    },
  ];
}

const permissionsMatrix = [
  {
    en: 'POS Checkout, Split Payments & Hold Cart',
    mm: 'POS အရောင်း၊ ခွဲပေးငွေနှင့် လှည်းခဏထားခြင်း',
    staff: true,
    owner: true,
  },
  {
    en: 'Online / COD Orders, Shipments & Returns',
    mm: 'အွန်လိုင်း/COD အော်ဒါ၊ ပို့ဆောင်မှုနှင့် ပြန်လဲ/ငွေပြန်',
    staff: true,
    owner: true,
  },
  {
    en: 'View Stock Quantities & Sell Prices',
    mm: 'စတော့အရေအတွက်နှင့် ရောင်းဈေး ကြည့်ရှုခြင်း',
    staff: true,
    owner: true,
  },
  {
    en: 'View Unit Costs & Stock Valuation',
    mm: 'အရင်းဈေး (Cost) နှင့် စတော့တန်ဖိုး ကြည့်ရှုခြင်း',
    staff: false,
    owner: true,
  },
  {
    en: 'Add / Edit / Delete Products, Variants & Colors',
    mm: 'ကုန်ပစ္စည်း၊ မျိုးကွဲနှင့် အရောင် ထည့်/ပြင်/ဖျက်',
    staff: false,
    owner: true,
  },
  {
    en: 'Update Stock (Restock / Exact Audit / Damaged)',
    mm: 'စတော့ပြင်ခြင်း (ဖြည့်/အတိအကျ/ပျက်စီး)',
    staff: false,
    owner: true,
  },
  {
    en: 'Owner Dashboard, Payment Ledger & Shop Expenses',
    mm: 'ဒက်ရှ်ဘုတ်၊ ငွေစာရင်းနှင့် ဆိုင်အသုံးစရိတ်',
    staff: false,
    owner: true,
  },
  {
    en: 'Suppliers, Purchase Orders & Payables',
    mm: 'ပေးသွင်းသူများနှင့် ဝယ်ယူအော်ဒါ (PO)',
    staff: false,
    owner: true,
  },
  {
    en: 'Monthly Closing, P&L Reports, Settings & Audit Logs',
    mm: 'စာရင်းပိတ်ခြင်း၊ အစီရင်ခံစာ၊ ဆက်တင်နှင့် စနစ်မှတ်တမ်း',
    staff: false,
    owner: true,
  },
];

const safetyGuards = {
  en: [
    'Locked Accounting Periods: No sales, expenses, stock changes, or edits/deletes can alter a locked month.',
    'Referential Integrity: Products, variants, colors, expense categories, and suppliers with historical transactions cannot be hard-deleted.',
    'Auto Balance Recalculation: Editing or deleting a manual ledger entry or expense automatically recalculates running balances.',
    'Immutable Audit Logs: System Logs are append-only and can never be edited or deleted.',
  ],
  mm: [
    'ပိတ်ထားသော စာရင်းကာလ: စာရင်းပိတ်ပြီးသောလအတွင်း အရောင်း၊ အသုံးစရိတ်၊ စတော့ သို့မဟုတ် ပြင်/ဖျက် လုပ်၍မရပါ။',
    'ဒေတာချိတ်ဆက်မှု ကာကွယ်ခြင်း: အရောင်း/ဝယ်ယူမှု မှတ်တမ်းရှိပြီးသော ပစ္စည်း၊ မျိုးကွဲ၊ အရောင်၊ အမျိုးအစားနှင့် ပေးသွင်းသူများကို အပြီးဖျက်၍မရပါ။',
    'လက်ကျန်ငွေ အလိုအလျောက် ပြန်တွက်ခြင်း: လက်ဖြင့်ထည့်ထားသော ငွေစာရင်း သို့မဟုတ် အသုံးစရိတ်ကို ပြင်/ဖျက်ပါက အကောင့်လက်ကျန် အလိုအလျောက် ပြန်တွက်ပေးပါသည်။',
    'ဖျက်၍မရသော စနစ်မှတ်တမ်း: Audit Log များသည် မှတ်တမ်းသစ်ထပ်ပေါင်းရန်သာဖြစ်ပြီး ပြင်/ဖျက် လုပ်၍မရပါ။',
  ],
};

export function GuideClient({ locale, role, branchName }: Props) {
  const t = uiCopy[locale];
  const [tab, setTab] = useState<GuideTab>(role === 'OWNER' ? 'admin' : 'staff');
  const [query, setQuery] = useState('');

  const staffSections = useMemo(() => getStaffSections(locale), [locale]);
  const adminSections = useMemo(() => getAdminSections(locale), [locale]);

  const filterList = (list: Section[]) => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((section) =>
      [
        section.title,
        section.badge,
        section.summary,
        section.tip ?? '',
        ...section.steps,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  };

  const visibleSections =
    tab === 'staff'
      ? filterList(staffSections)
      : tab === 'admin'
        ? filterList(adminSections)
        : [];

  return (
    <div className="space-y-5">
      <section className="ui-hero-card overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <img
              src="/logo.png"
              alt="Get On Fashion"
              width={64}
              height={64}
              className="h-14 w-14 shrink-0 rounded-full border-2 border-[#d4a446]/80 bg-black object-cover shadow-md sm:h-16 sm:w-16"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#f5d07a]">{t.eyebrow}</p>
              <h1 className="font-display mt-0.5 text-2xl font-bold text-white sm:text-3xl">
                {t.title}
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-white/80 sm:text-sm">
                {t.subtitle}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white">
              <UserCheck size={14} className="text-[#f5d07a]" />
              {t.yourRole}: {role === 'OWNER' ? t.owner : t.staff}
            </span>
            <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs text-white/85">
              {branchName}
            </span>
          </div>
        </div>
      </section>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-hairline pb-px">
        {(
          [
            { key: 'staff', label: t.tabs.staff, icon: ShoppingCart },
            { key: 'admin', label: t.tabs.admin, icon: ShieldCheck },
            { key: 'rules', label: t.tabs.rules, icon: LockKeyhole },
            { key: 'pwa', label: t.tabs.pwa, icon: Smartphone },
          ] as const
        ).map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 px-3.5 text-sm font-medium transition ${
              tab === key
                ? 'border-primary text-primary'
                : 'border-transparent text-steel hover:text-charcoal'
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {(tab === 'staff' || tab === 'admin') && (
        <>
          <div className="relative">
            <Search
              size={18}
              className="pointer-events-none absolute left-3.5 top-3 text-steel"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t.searchPlaceholder}
              className="h-11 w-full rounded-lg border border-hairline-strong bg-canvas pl-10 pr-4 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/20"
            />
          </div>

          {visibleSections.length === 0 ? (
            <div className="ui-card p-8 text-center text-sm text-steel">
              {t.noMatches}
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {visibleSections.map((section) => {
                const canOpen =
                  Boolean(section.href) &&
                  (!section.ownerOnly || role === 'OWNER');
                return (
                  <article
                    key={section.id}
                    className="ui-card flex flex-col justify-between p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md bg-surface px-2.5 py-0.5 text-xs font-semibold text-primary">
                          {section.badge}
                        </span>
                        {section.ownerOnly ? (
                          <span className="rounded-md border border-primary/20 bg-primary/5 px-2 py-0.5 text-[11px] font-medium text-primary">
                            {t.ownerOnlyTag}
                          </span>
                        ) : null}
                      </div>
                      <h2 className="mt-2.5 text-base font-semibold leading-relaxed text-primary sm:text-lg">
                        {section.title}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-steel sm:text-sm">
                        {section.summary}
                      </p>

                      <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-charcoal">
                        {section.steps.map((step, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold tabular-nums text-primary">
                              {idx + 1}
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>

                      {section.tip ? (
                        <div className="mt-4 rounded-lg border border-success/25 bg-tint-mint/45 px-3.5 py-2.5 text-xs leading-relaxed text-[#0e6b22]">
                          <b>{t.tipLabel}: </b>
                          {section.tip}
                        </div>
                      ) : null}
                    </div>

                    {canOpen && section.href ? (
                      <div className="mt-4 border-t border-hairline-soft pt-3.5">
                        <Link
                          href={`/${locale}${section.href}`}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-white transition hover:bg-primary-hover"
                        >
                          {section.hrefLabel ?? t.openPage}
                          <ArrowRight size={14} />
                        </Link>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === 'rules' && (
        <div className="space-y-5">
          <section className="ui-card p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
              <BookOpen size={18} />
              {t.statusLegendTitle}
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-success/25 bg-tint-mint/40 p-3.5">
                <span className="badge-safe inline-flex rounded-md px-2 py-0.5 text-xs font-semibold">
                  {t.statusSafe}
                </span>
                <p className="mt-2 text-xs leading-relaxed text-[#0e6b22]">
                  {t.statusSafeDesc}
                </p>
              </div>
              <div className="rounded-lg border border-warning/25 bg-tint-peach/45 p-3.5">
                <span className="badge-warn inline-flex rounded-md px-2 py-0.5 text-xs font-semibold">
                  {t.statusWarn}
                </span>
                <p className="mt-2 text-xs leading-relaxed text-[#793400]">
                  {t.statusWarnDesc}
                </p>
              </div>
              <div className="rounded-lg border border-error/25 bg-tint-rose/50 p-3.5">
                <span className="badge-danger inline-flex rounded-md px-2 py-0.5 text-xs font-semibold">
                  {t.statusDanger}
                </span>
                <p className="mt-2 text-xs leading-relaxed text-[#9b1c1c]">
                  {t.statusDangerDesc}
                </p>
              </div>
            </div>
          </section>

          <section className="ui-card overflow-hidden">
            <div className="border-b border-hairline px-5 py-4">
              <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
                <ShieldCheck size={18} />
                {t.matrixTitle}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface text-xs font-semibold text-steel">
                  <tr>
                    <th className="px-4 py-3">{t.featureCol}</th>
                    <th className="px-4 py-3 text-center">{t.staffCol}</th>
                    <th className="px-4 py-3 text-center">{t.ownerCol}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline-soft">
                  {permissionsMatrix.map((row) => (
                    <tr key={row.en} className="hover:bg-surface-soft">
                      <td className="px-4 py-3 font-medium text-ink">
                        {locale === 'mm' ? row.mm : row.en}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {row.staff ? (
                          <span className="badge-safe inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold">
                            <CheckCircle2 size={12} />
                            {locale === 'mm' ? 'ရသည်' : 'Allowed'}
                          </span>
                        ) : (
                          <span className="inline-flex rounded-md bg-tint-gray px-2 py-0.5 text-xs text-steel">
                            —
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="badge-safe inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold">
                          <CheckCircle2 size={12} />
                          {locale === 'mm' ? 'ရသည်' : 'Full'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="ui-card p-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-primary">
              <AlertTriangle size={18} className="text-warning" />
              {t.guardTitle}
            </h2>
            <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-charcoal">
              {safetyGuards[locale].map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2
                    size={16}
                    className="mt-1 shrink-0 text-[#0e6b22]"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {tab === 'pwa' && (
        <div className="space-y-4">
          <div className="ui-card p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-primary">
              <Smartphone size={20} />
              {t.pwaHeroTitle}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-steel">
              {t.pwaHeroSubtitle}
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <section className="ui-card p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-white">
                  <Share size={18} />
                </span>
                <h3 className="text-base font-semibold text-primary">
                  {t.iosTitle}
                </h3>
              </div>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-charcoal">
                {t.iosSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold tabular-nums text-white">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-hairline bg-surface-soft px-3.5 py-2.5 text-xs text-slate">
                <PlusSquare size={15} className="shrink-0 text-primary" />
                <span>{t.iosNote}</span>
              </div>
            </section>

            <section className="ui-card p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0e6b22] text-white">
                  <Download size={18} />
                </span>
                <h3 className="text-base font-semibold text-primary">
                  {t.androidTitle}
                </h3>
              </div>
              <ol className="mt-4 space-y-3 text-sm leading-relaxed text-charcoal">
                {t.androidSteps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0e6b22] text-[11px] font-semibold tabular-nums text-white">
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-success/25 bg-tint-mint/45 px-3.5 py-2.5 text-xs text-[#0e6b22]">
                <CheckCircle2 size={15} className="shrink-0" />
                <span>{t.androidNote}</span>
              </div>
            </section>
          </div>

          <section className="ui-card p-5">
            <h3 className="text-sm font-semibold text-primary">
              {locale === 'mm'
                ? 'အမြန်သွားရန် စာမျက်နှာများ'
                : 'Quick Workspace Shortcuts'}
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {[
                { href: '/pos', en: 'POS Sales', mm: 'အရောင်း POS', icon: ShoppingCart, owner: false },
                { href: '/orders', en: 'Orders & COD', mm: 'အော်ဒါများ', icon: ClipboardList, owner: false },
                { href: '/stock', en: 'Stock List', mm: 'စတော့', icon: Boxes, owner: false },
                { href: '/owner/ledger', en: 'Payment Ledger', mm: 'ငွေစာရင်း', icon: WalletCards, owner: true },
                { href: '/owner/expenses', en: 'Expenses', mm: 'အသုံးစရိတ်', icon: ReceiptText, owner: true },
                { href: '/owner/suppliers', en: 'Suppliers', mm: 'ပေးသွင်းသူများ', icon: Truck, owner: true },
                { href: '/owner/reports', en: 'Reports', mm: 'အစီရင်ခံစာများ', icon: BarChart3, owner: true },
                { href: '/owner/logs', en: 'System Logs', mm: 'စနစ်မှတ်တမ်း', icon: FileClock, owner: true },
                { href: '/owner/settings', en: 'Settings', mm: 'ဆက်တင်များ', icon: Settings, owner: true },
              ]
                .filter((item) => !item.owner || role === 'OWNER')
                .map(({ href, en, mm, icon: Icon }) => (
                  <Link
                    key={href}
                    href={`/${locale}${href}`}
                    className="flex min-h-11 items-center gap-2 rounded-lg border border-hairline bg-surface-soft px-3 py-2 text-xs font-medium text-charcoal transition hover:border-primary/40 hover:bg-canvas hover:text-primary"
                  >
                    <Icon size={15} className="shrink-0 text-primary" />
                    <span className="truncate">{locale === 'mm' ? mm : en}</span>
                  </Link>
                ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
