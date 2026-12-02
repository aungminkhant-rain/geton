import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const categories = [
  ['PNT', 'Pants', 'ဘောင်းဘီ', ['29','30','32','34','36','38','40']], ['COT', 'Coats & Suits', 'ကုတ်နှင့်ဝတ်စုံ', ['29','30','32','34','36','38']], ['KCT', 'Baby / Kids Coats', 'ကလေးကုတ်', ['48','50','52','54','56','58','60']], ['OUT', 'Outerwear', 'အပြင်ဝတ်', ['M','L','XL','2XL','3XL']], ['SHT', 'Shirts', 'ရှပ်အင်္ကျီ', ['M','L','XL','2XL','3XL']], ['SPT', 'Sport Shirts', 'အားကစားအင်္ကျီ', ['L','XL','2XL','3XL']], ['VST', 'Vests', 'အင်္ကျီလက်ပြတ်', ['S','M','L','XL']], ['SHO', 'Shoes', 'ဖိနပ်', ['40','41','42','43','44']], ['ACC', 'Accessories', 'အသုံးအဆောင်', ['FS']]
] as const;
const products = [
  ['PNT','Arrow style pant','Arrow style pant'], ['PNT','Armani style pant','Armani style pant'], ['PNT','Get On style pant','Get On style pant'], ['PNT','Chino pant','Chino pant'], ['PNT','ဒဲ့ပွ style pant','ဒဲ့ပွ style pant'], ['PNT','Boss Chino pant','Boss Chino pant'],
  ['COT','Bla Zer coat အပေါ်ပိုင်း','Bla Zer coat အပေါ်ပိုင်း'], ['COT','Armani coat အပေါ်ပိုင်း','Armani coat အပေါ်ပိုင်း'], ['COT','Armani coat one set','Armani coat one set'], ['COT','Geton coat one set','Geton coat one set'], ['COT','Arrow coat one set','Arrow coat one set'], ['COT','Pierre Cardin coat one set','Pierre Cardin coat one set'], ['COT','Double breast ကြောင်ခြစ် one set','Double breast ကြောင်ခြစ် one set'], ['COT','Double breast အရိပ် one set','Double breast အရိပ် one set'],
  ['KCT','ခလေး coat 3pcs','ခလေး coat 3pcs'], ['OUT','Zip coat','Zip coat'], ['OUT','LV ဂျာကင်','LV ဂျာကင်'], ['OUT','စွယ်တာ လည်ထောင်','စွယ်တာ လည်ထောင်'],
  ['SHT','Shirt ဆွဲသား လက်တို','Shirt ဆွဲသား လက်တို'], ['SHT','Shirt ဆွဲသား လက်ရှည်','Shirt ဆွဲသား လက်ရှည်'], ['SHT','Shirt ချီသား','Shirt ချီသား'], ['SHT','Shirt ဆွဲသား ကနုတ်','Shirt ဆွဲသား ကနုတ်'], ['SHT','Armani shirt အရောင်စုံ','Armani shirt အရောင်စုံ'], ['SHT','PC shirt','PC shirt'], ['SHT','Armani လည်ဂတုံး','Armani လည်ဂတုံး'], ['SHT','ZARA Tshirt','ZARA Tshirt'],
  ['SPT','DG sportshirt','DG sportshirt'], ['SPT','Burberry sportshirt','Burberry sportshirt'], ['SPT','Armani sportshirt','Armani sportshirt'], ['SPT','အစင်း sportshirt','အစင်း sportshirt'], ['SPT','ပတ်လည်အစင်း sportshirt','ပတ်လည်အစင်း sportshirt'], ['VST','Vest','Vest'], ['SHO','Shoe','ဖိနပ်'],
  ['ACC','Neck tie (ဇစ်)','Neck tie (ဇစ်)'], ['ACC','Neck tie (ချီတိုင်)','Neck tie (ချီတိုင်)'], ['ACC','ခါးပတ်','ခါးပတ်'], ['ACC','Shirt stay','Shirt stay'], ['ACC','Boy lar (ကြိုး)','Boy lar (ကြိုး)'], ['ACC','သံကလစ်','သံကလစ်'], ['ACC','Coat လက်ကြယ်သီး','Coat လက်ကြယ်သီး'], ['ACC','ခြေအိတ်','ခြေအိတ်']
] as const;
const colors = [['STD','Standard','စံ',''], ['WHT','White','အဖြူ','#FFFFFF'], ['BLK','Black','အနက်','#000000'], ['NVY','Navy','နီဗီ','#0A1530'], ['GRY','Grey','မီးခိုး','#808080'], ['BLU','Blue','အပြာ','#2563EB'], ['BRN','Brown','အညို','#8B4513'], ['BGE','Beige','အဝါဖျော့','#D8C3A5']] as const;
const expenses = [['Rent','ဆိုင်ငှားရမ်းခ',false], ['Electricity','မီးဖိုး',false], ['Staff Salary','ဝန်ထမ်းလစာ',false], ['Meals','စားစရိတ်',false], ['Owner Withdrawal','ပိုင်ရှင်ထုတ်ယူငွေ',true], ['Misc','အထွေထွေ',false]] as const;

async function main() {
  const branch = await prisma.branch.upsert({ where: { code: 'MAIN' }, update: { name: 'Main Store' }, create: { code: 'MAIN', name: 'Main Store' } });
  const categoryMap = new Map<string, { id: string; sizes: readonly string[] }>();
  for (const [code, nameEn, nameMm, sizes] of categories) { const category = await prisma.category.upsert({ where: { code }, update: { nameEn, nameMm, defaultSizes: sizes }, create: { code, nameEn, nameMm, defaultSizes: sizes } }); categoryMap.set(code, { id: category.id, sizes }); }
  const colorMap = new Map<string, string>();
  for (const [code, nameEn, nameMm, hexCode] of colors) { const color = await prisma.color.upsert({ where: { code }, update: { nameEn, nameMm, hexCode: hexCode || null }, create: { code, nameEn, nameMm, hexCode: hexCode || null } }); colorMap.set(code, color.id); }
  const sequenceByCategory = new Map<string, number>();
  for (const [categoryCode, nameEn, nameMm] of products) {
    const category = categoryMap.get(categoryCode)!; const seqNumber = (sequenceByCategory.get(categoryCode) ?? 0) + 1; sequenceByCategory.set(categoryCode, seqNumber);
    const product = await prisma.product.upsert({ where: { categoryId_seqNumber: { categoryId: category.id, seqNumber } }, update: { nameEn, nameMm }, create: { categoryId: category.id, seqNumber, nameEn, nameMm } });
    const sizes = nameEn === 'ZARA Tshirt' ? ['L','XL','2XL'] : nameEn === 'စွယ်တာ လည်ထောင်' ? ['FS'] : category.sizes;
    for (const size of sizes) { const itemCode = `${categoryCode}-${String(seqNumber).padStart(3,'0')}-STD-${size}`; const variant = await prisma.productVariant.upsert({ where: { itemCode }, update: {}, create: { productId: product.id, colorId: colorMap.get('STD')!, size, itemCode } }); await prisma.branchStock.upsert({ where: { branchId_variantId: { branchId: branch.id, variantId: variant.id } }, update: {}, create: { branchId: branch.id, variantId: variant.id } }); }
  }
  for (const [nameEn, nameMm, isOwnerDrawing] of expenses) await prisma.expenseCategory.upsert({ where: { nameEn }, update: { nameMm, isOwnerDrawing }, create: { nameEn, nameMm, isOwnerDrawing } });
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
