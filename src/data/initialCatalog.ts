import { ProductCategory } from '../types';

export interface SeedProductTemplate {
  id: string;
  name: string;
  description: string;
  priceIqd: number;
  stock: number;
  category: ProductCategory;
  imageUrl: string;
}

export const INITIAL_CATALOG_PRODUCTS: SeedProductTemplate[] = [
  {
    id: 'ilap-air-pro-14',
    name: 'iLap Air Pro 14 — معالج M3 وذاكرة 16GB',
    description:
      'حاسوب محمول فائق النحافة بهيكل ألمنيوم مصقول وشاشة 2.8K عالية الدقة، مع قرص تخزين NVMe SSD سعة 512GB وبطارية تدوم حتى 16 ساعة عمل متواصلة.',
    priceIqd: 1450000,
    stock: 9,
    category: 'laptops',
    imageUrl: './src/assets/images/product_ultrabook_pro_1796322754322.jpg',
  },
  {
    id: 'ilap-titan-rtx-16',
    name: 'iLap Titan G16 — كارت شاشة RTX 4070',
    description:
      'جهاز أداء فائق للألعاب والمونتاج الهندسي، مزود بمعالج Core i9 الجيل الرابع عشر، شاشة 16 بوصة بتردد 240Hz، ونظام تبريد مزدوج هادئ.',
    priceIqd: 2150000,
    stock: 5,
    category: 'gaming',
    imageUrl: './src/assets/images/product_gaming_laptop_1796322752930.jpg',
  },
  {
    id: 'ilap-studio-anc-headphones',
    name: 'سماعة iLap Studio ANC اللاسلكية',
    description:
      'سماعة رأس احترافية بعزل ضوضاء نشط ذكي، وسائد جلدية مريحة للاستخدام الطويل، وصوت نقي عالي الدقة مع شحن سريع عبر منفذ USB-C.',
    priceIqd: 195000,
    stock: 14,
    category: 'audio',
    imageUrl: './src/assets/images/product_wireless_headphones_1796322754647.jpg',
  },
  {
    id: 'ilap-mech-key-mouse-kit',
    name: 'طقم لوحة مفاتيح ميكانيكية وماوس لاسلكي',
    description:
      'لوحة مفاتيح ألمنيوم مدمجة بمفاتيح هادئة سريعة الاستجابة مع قرص تحكم معدني وماوس مريح بدقة استشعار عالية للعمل اليومي.',
    priceIqd: 145000,
    stock: 18,
    category: 'accessories',
    imageUrl: './src/assets/images/product_mechanical_keyboard_1796322753796.jpg',
  },
  {
    id: 'ilap-gan-hub-bundle',
    name: 'موزع USB-C متعدد المنافذ وشاحن GaN 65W',
    description:
      'حزمة شحن وتوصيل متكاملة تتضمن موزع ألمنيوم 7 في 1 مع منفذ HDMI 4K وشاحن GaN سريع بقدرة 65 واط وكابل مضفر عالي التحمل.',
    priceIqd: 85000,
    stock: 25,
    category: 'accessories',
    imageUrl: './src/assets/images/product_usbc_accessories_1796322754186.jpg',
  },
];

export const PRESET_PRODUCT_IMAGES = [
  {
    label: 'لابتوب فضي ألترابوك',
    url: './src/assets/images/product_ultrabook_pro_1796322754322.jpg',
  },
  {
    label: 'لابتوب ألعاب أسود',
    url: './src/assets/images/product_gaming_laptop_1796322752930.jpg',
  },
  {
    label: 'سماعة لاسلكية احترافية',
    url: './src/assets/images/product_wireless_headphones_1796322754647.jpg',
  },
  {
    label: 'كيبورد وماوس ميكانيكي',
    url: './src/assets/images/product_mechanical_keyboard_1796322753796.jpg',
  },
  {
    label: 'موزع USB-C وشاحن سريع',
    url: './src/assets/images/product_usbc_accessories_1796322754186.jpg',
  },
];
