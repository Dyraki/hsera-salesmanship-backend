import { Target, JenisTarget } from '../../domain/entities/Target';

export const PACK_PER_KARTON = 800;

export const BULAN_LABELS_ID = [
  '',
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/**
 * Resolves the effective daily target for a district, branch, and date
 * following strict precedence: District > Operation Unit > Global,
 * and Exact Day (1..6) > Weekday Group (7) > All Days (null).
 */
export function resolveDailyTarget(
  allTargets: Target[],
  districtId: string,
  ouKode: string,
  jenisTarget: JenisTarget,
  date: Date,
  hariKunjungan: number
): number | null {
  const targetTime = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());

  const matched = allTargets.filter((t) => {
    if (t.jenisTarget !== jenisTarget) return false;
    if (!t.isActive()) return false;

    const dari = new Date(t.berlakuDari);
    const dariTime = Date.UTC(dari.getUTCFullYear(), dari.getUTCMonth(), dari.getUTCDate());
    if (dariTime > targetTime) return false;

    if (t.berlakuSampai) {
      const sampai = new Date(t.berlakuSampai);
      const sampaiTime = Date.UTC(sampai.getUTCFullYear(), sampai.getUTCMonth(), sampai.getUTCDate());
      if (sampaiTime < targetTime) return false;
    }

    const isDistrict = t.districtId === districtId;
    const isOu = !t.districtId && t.ouKode === ouKode;
    const isGlobal = !t.districtId && !t.ouKode;
    if (!isDistrict && !isOu && !isGlobal) return false;

    if (hariKunjungan >= 1 && hariKunjungan <= 5) {
      if (
        t.hariKunjungan !== null &&
        t.hariKunjungan !== undefined &&
        t.hariKunjungan !== 7 &&
        t.hariKunjungan !== hariKunjungan
      ) {
        return false;
      }
    } else if (hariKunjungan === 6) {
      if (t.hariKunjungan !== null && t.hariKunjungan !== undefined && t.hariKunjungan !== 6) {
        return false;
      }
    }
    return true;
  });

  if (matched.length === 0) return null;

  const getRank = (t: Target): number => {
    const isDistrict = t.districtId === districtId;
    const isOu = !t.districtId && t.ouKode === ouKode;
    const isExact = t.hariKunjungan === hariKunjungan;
    const isWeekday = t.hariKunjungan === 7;

    if (isDistrict) {
      if (isExact) return 1;
      if (isWeekday) return 2;
      return 3;
    }
    if (isOu) {
      if (isExact) return 4;
      if (isWeekday) return 5;
      return 6;
    }
    if (isExact) return 7;
    if (isWeekday) return 8;
    return 9;
  };

  matched.sort((a, b) => {
    const rankDiff = getRank(a) - getRank(b);
    if (rankDiff !== 0) return rankDiff;
    return new Date(b.berlakuDari).getTime() - new Date(a.berlakuDari).getTime();
  });

  return Number(matched[0].nilai);
}

/**
 * Computes percentage growth safely when previous period baseline may be zero.
 */
export function computeGrowthPercent(current: number, previous: number): number | null {
  if (previous <= 0) {
    return current > 0 ? 100 : null;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/**
 * Counts effective sales workdays (Monday..Saturday) between two 1-based day numbers in a month.
 */
export function countWorkdaysInRange(
  year: number,
  month: number,
  startDay: number,
  endDay: number
): number {
  if (endDay < startDay) return 0;
  let count = 0;
  for (let d = startDay; d <= endDay; d++) {
    const dt = new Date(Date.UTC(year, month - 1, d));
    const isoDay = ((dt.getUTCDay() + 6) % 7) + 1;
    if (isoDay >= 1 && isoDay <= 6) count++;
  }
  return count;
}
