import type { CentralDirectorate, PostalOffice, WilayaUnit } from '../types/domain';

export const CENTRAL_DIRECTORATES: CentralDirectorate[] = [
  {
    id: 'dir-hr',
    name: 'المديرية المركزية للموارد البشرية والتكوين',
    headTitle: 'مدير الموارد البشرية (صلاحيات كاملة)',
    scope: 'تسيير المسار المهني، التقييم الدوري، خطط التكوين، والرقابة الإدارية عبر 58 ولاية.',
  },
  {
    id: 'dir-network',
    name: 'مديرية الشبكة والعمليات البريدية',
    headTitle: 'مدير العمليات البريدية',
    scope: 'متابعة القباضات الرئيسية، مكاتب البريد، ومراكز الفرز والتوزيع.',
  },
  {
    id: 'dir-finance',
    name: 'مديرية الحسابات البريدية والخدمات المالية (CCP)',
    headTitle: 'المدير المالي',
    scope: 'مراقبة السيولة، سلامة العمليات المالية، والخدمات النقدية.',
  },
  {
    id: 'dir-digital',
    name: 'مديرية الأنظمة المعلوماتية والخدمات الرقمية',
    headTitle: 'مدير الرقمنة و BaridiMob',
    scope: 'البطاقة الذهبية، الدفع الإلكتروني، وأمن المنصات الرقمية.',
  },
  {
    id: 'dir-audit',
    name: 'المفتشية العامة للرقابة والنزاهة',
    headTitle: 'المفتش العام',
    scope: 'التفتيش الميداني، متابعة الامتثال، ومعالجة تنبيهات الأمن والنزاهة.',
  },
  {
    id: 'dir-ems',
    name: 'مديرية البريد السريع والطرود واللوجستيك',
    headTitle: 'مدير التوزيع واللوجستيك',
    scope: 'تنسيق النقل البريدي والتوزيع السريع (EMS) والربط بين الولايات.',
  },
];

interface RawWilayaEntry {
  code: string;
  name: string;
  region: 'الوسط' | 'الشرق' | 'الغرب' | 'الجنوب';
  extraOffice?: string;
}

const RAW_WILAYAS: RawWilayaEntry[] = [
  { code: '01', name: 'أدرار', region: 'الجنوب' },
  { code: '02', name: 'الشلف', region: 'الوسط' },
  { code: '03', name: 'الأغواط', region: 'الجنوب' },
  { code: '04', name: 'أم البواقي', region: 'الشرق' },
  { code: '05', name: 'باتنة', region: 'الشرق' },
  { code: '06', name: 'بجاية', region: 'الشرق', extraOffice: 'مكتب بريد بجاية' },
  { code: '07', name: 'بسكرة', region: 'الجنوب' },
  { code: '08', name: 'بشار', region: 'الجنوب' },
  { code: '09', name: 'البليدة', region: 'الوسط' },
  { code: '10', name: 'البويرة', region: 'الوسط' },
  { code: '11', name: 'تمنراست', region: 'الجنوب' },
  { code: '12', name: 'تبسة', region: 'الشرق' },
  { code: '13', name: 'تلمسان', region: 'الغرب' },
  { code: '14', name: 'تيارت', region: 'الغرب' },
  { code: '15', name: 'تيزي وزو', region: 'الوسط' },
  { code: '16', name: 'الجزائر', region: 'الوسط', extraOffice: 'مكتب بريد حيدرة' },
  { code: '17', name: 'الجلفة', region: 'الوسط' },
  { code: '18', name: 'جيجل', region: 'الشرق' },
  { code: '19', name: 'سطيف', region: 'الشرق', extraOffice: 'مركز الفرز الجهوي' },
  { code: '20', name: 'سعيدة', region: 'الغرب' },
  { code: '21', name: 'سكيكدة', region: 'الشرق' },
  { code: '22', name: 'سيدي بلعباس', region: 'الغرب' },
  { code: '23', name: 'عنابة', region: 'الشرق' },
  { code: '24', name: 'قالمة', region: 'الشرق' },
  { code: '25', name: 'قسنطينة', region: 'الشرق', extraOffice: 'مديرية الوحدة الولائية' },
  { code: '26', name: 'المدية', region: 'الوسط' },
  { code: '27', name: 'مستغانم', region: 'الغرب' },
  { code: '28', name: 'المسيلة', region: 'الوسط' },
  { code: '29', name: 'معسكر', region: 'الغرب' },
  { code: '30', name: 'ورقلة', region: 'الجنوب' },
  { code: '31', name: 'وهران', region: 'الغرب', extraOffice: 'مكتب وهران المركزي' },
  { code: '32', name: 'البيض', region: 'الغرب' },
  { code: '33', name: 'إليزي', region: 'الجنوب' },
  { code: '34', name: 'برج بوعريريج', region: 'الشرق' },
  { code: '35', name: 'بومرداس', region: 'الوسط' },
  { code: '36', name: 'الطارف', region: 'الشرق' },
  { code: '37', name: 'تندوف', region: 'الجنوب' },
  { code: '38', name: 'تيسمسيلت', region: 'الغرب' },
  { code: '39', name: 'الوادي', region: 'الجنوب' },
  { code: '40', name: 'خنشلة', region: 'الشرق' },
  { code: '41', name: 'سوق أهراس', region: 'الشرق' },
  { code: '42', name: 'تيبازة', region: 'الوسط' },
  { code: '43', name: 'ميلة', region: 'الشرق' },
  { code: '44', name: 'عين الدفلى', region: 'الوسط' },
  { code: '45', name: 'النعامة', region: 'الغرب' },
  { code: '46', name: 'عين تموشنت', region: 'الغرب' },
  { code: '47', name: 'غرداية', region: 'الجنوب' },
  { code: '48', name: 'غليزان', region: 'الغرب' },
  { code: '49', name: 'تيميمون', region: 'الجنوب' },
  { code: '50', name: 'برج باجي مختار', region: 'الجنوب' },
  { code: '51', name: 'أولاد جلال', region: 'الجنوب' },
  { code: '52', name: 'بني عباس', region: 'الجنوب' },
  { code: '53', name: 'إن صالح', region: 'الجنوب' },
  { code: '54', name: 'إن قزام', region: 'الجنوب' },
  { code: '55', name: 'تقرت', region: 'الجنوب' },
  { code: '56', name: 'جانت', region: 'الجنوب' },
  { code: '57', name: 'المغير', region: 'الجنوب' },
  { code: '58', name: 'المنيعة', region: 'الجنوب' },
];

export const ALGERIA_WILAYAS: WilayaUnit[] = RAW_WILAYAS.map((w) => {
  const offices: PostalOffice[] = [
    {
      id: `off-${w.code}-upw`,
      name: `مديرية الوحدة الولائية - ${w.name}`,
      code: `${w.code}000-UPW`,
      type: 'مديرية ولائية',
    },
    {
      id: `off-${w.code}-rp`,
      name: w.code === '16' ? 'القباضة الرئيسية' : `القباضة الرئيسية - ${w.name}`,
      code: `${w.code}001-RP`,
      type: 'قباضة رئيسية',
    },
    {
      id: `off-${w.code}-ctr`,
      name: `مكتب البريد المركزي - ${w.name}`,
      code: `${w.code}002-BC`,
      type: 'مكتب مركزي',
    },
    {
      id: `off-${w.code}-tri`,
      name: `مركز الفرز والتوزيع - ${w.name}`,
      code: `${w.code}003-TRI`,
      type: 'مركز فرز وتوزيع',
    },
  ];

  if (w.extraOffice && !offices.some((o) => o.name === w.extraOffice)) {
    offices.push({
      id: `off-${w.code}-ext`,
      name: w.extraOffice,
      code: `${w.code}004-EX`,
      type: w.extraOffice.includes('فرز') ? 'مركز فرز وتوزيع' : 'مكتب فرعي',
    });
  }

  return {
    code: w.code,
    name: w.name,
    region: w.region,
    directorateName: `مديرية الوحدة الولائية للبريد - ${w.name}`,
    offices,
  };
});

export function getWilayaByCode(code: string): WilayaUnit | undefined {
  return ALGERIA_WILAYAS.find((w) => w.code === code);
}

export function getWilayaByName(name: string): WilayaUnit | undefined {
  return ALGERIA_WILAYAS.find((w) => w.name === name);
}

export function getOfficesForWilaya(
  wilayaCode: string,
  customOffices: Record<string, PostalOffice[]> = {},
): PostalOffice[] {
  const base = getWilayaByCode(wilayaCode)?.offices ?? [];
  const extras = customOffices[wilayaCode] ?? [];
  return [...base, ...extras];
}
