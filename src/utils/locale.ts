const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const ALIASES: Record<string, string> = {
  monday: 'Senin',
  tuesday: 'Selasa',
  wednesday: 'Rabu',
  thursday: 'Kamis',
  friday: 'Jumat',
  saturday: 'Sabtu',
  sunday: 'Minggu',
  "jum'at": 'Jumat',
  ahad: 'Minggu',
};
const STATUS: Record<string, string> = {
  ongoing: 'Sedang tayang',
  completed: 'Tamat',
  complete: 'Tamat',
  upcoming: 'Segera tayang',
  hiatus: 'Hiatus',
};

/** Samakan nama hari dari API (Inggris/Indonesia) ke Bahasa Indonesia. */
export function toDay(value = ''): string {
  const key = value.trim().toLowerCase();
  return ALIASES[key] ?? DAYS.find((d) => d.toLowerCase() === key) ?? value;
}
export const toStatus = (value = '') => STATUS[value.trim().toLowerCase()] ?? value;
export const dayOrder = (day: string) => DAYS.indexOf(day) + 1 || 99;
export const today = () => DAYS[(new Date().getDay() + 6) % 7];
