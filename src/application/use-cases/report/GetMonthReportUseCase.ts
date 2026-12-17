import { IDistrictRepository } from '../../../domain/repositories/IDistrictRepository';
import { ITargetRepository } from '../../../domain/repositories/ITargetRepository';
import { IBrandRepository } from '../../../domain/repositories/IBrandRepository';
import { prisma } from '../../../infrastructure/database/prisma';
import { Prisma } from '@prisma/client';
import { authBackendService } from '../../../infrastructure/services/AuthBackendServiceClient';
import {
  BULAN_LABELS_ID,
  PACK_PER_KARTON,
  computeGrowthPercent,
  countWorkdaysInRange,
  resolveDailyTarget,
} from '../../../infrastructure/utils/targetResolver';

export type MonthComparisonMode = 'SAME_DAY' | 'FULL_MONTH';
export type MonthPacingStatus = 'ON_PACE' | 'SLIGHTLY_BEHIND' | 'AT_RISK' | 'NO_TARGET';
export type BrandDailyTrendStatus =
  | 'TUMBUH_KONSISTEN'
  | 'FLUKTUATIF'
  | 'MENURUN'
  | 'TIDAK_ADA_DATA';

export interface MonthReportInput {
  year?: number;
  month?: number;
  cutoffDay?: number;
  comparisonMode?: MonthComparisonMode;
  ouKode?: string;
  ouKodeIn?: string[];
  districtId?: string;
  brandId?: string;
  token?: string;
}

export interface MonthAvailableOption {
  year: number;
  month: number;
  label: string;
  rows: number;
}

export interface BrandDropdownOption {
  id: string;
  kode: string;
  nama: string;
  kategori: string;
  urutan: number;
}

export interface MonthSummaryKpiMetric {
  realisasiMtd: number;
  prevComparable: number;
  prevFullMonth: number;
  delta: number;
  growthPercent: number | null;
  targetMtd: number;
  achievementMtdPercent: number;
  targetFullMonth: number;
  dailyAvg: number;
  projectedEndOfMonth: number;
  projectedAchievementPercent: number;
  pacingStatus: MonthPacingStatus;
}

export interface EffectiveDayGapSummary {
  currEffectiveDays: number;
  prevEffectiveDays: number;
  gapEffectiveDays: number;
  currManDays: number;
  prevManDays: number;
  gapManDays: number;
  currAvgPerManDay: number;
  prevAvgPerManDay: number;
  manDayGrowthPercent: number | null;
  currCalendarWorkdays: number;
  prevCalendarWorkdays: number;
  totalCurrVolume: number;
  totalPrevVolume: number;
  totalGapVolume: number;
  totalGrowthPercent: number | null;
  currAvgPerEffectiveDay: number;
  prevAvgPerEffectiveDay: number;
  effectiveDailyDelta: number;
  effectiveDailyGrowthPercent: number | null;
  gapGrowthPercentPoints: number | null;
  estimatedDayGapImpact: number;
  performanceDeltaPack: number;
}

export interface MonthDailyCurveValues {
  kunjungan: number;
  ec: number;
  bd: number;
  volume: number;
}

export interface MonthDailyCurvePoint {
  day: number;
  currDate: string | null;
  prevDate: string | null;
  isCurrWorkday: boolean;
  hasCurrVisit: boolean;
  currDaily: MonthDailyCurveValues;
  currCumulative: MonthDailyCurveValues | null;
  prevDaily: MonthDailyCurveValues;
  prevCumulative: MonthDailyCurveValues | null;
  targetCumulative: MonthDailyCurveValues;
}

export interface MonthMetricComparison {
  realisasiMtd: number;
  prevComparable: number;
  delta: number;
  growthPercent: number | null;
  targetMtd: number;
  achievementMtdPercent: number;
  targetFullMonth: number;
  projectedEndOfMonth: number;
  projectedAchievementPercent: number;
}

export interface MonthOuSummaryRow {
  ouKode: string;
  ouName: string;
  districtCount: number;
  normalDays: number;
  prevNormalDays: number;
  gapEffectiveDays: number;
  noVisitDays: number;
  currAvgVolumePerEffectiveDay: number;
  prevAvgVolumePerEffectiveDay: number;
  effectiveDailyVolumeGrowthPercent: number | null;
  kunjungan: MonthMetricComparison;
  ec: MonthMetricComparison;
  bd: MonthMetricComparison;
  volume: MonthMetricComparison;
  volumeKartonMtd: number;
  strikeRate: number;
  prevStrikeRate: number;
  dropSize: number;
  prevDropSize: number;
  bdRatio: number;
  pacingStatus: MonthPacingStatus;
}

export interface MonthDistrictBreakdownRow {
  districtId: string;
  districtKode: string;
  ouKode: string;
  ouName: string;
  salesmanName: string;
  normalDays: number;
  prevNormalDays: number;
  gapEffectiveDays: number;
  noVisitDays: number;
  finalDays: number;
  draftDays: number;
  currAvgVolumePerEffectiveDay: number;
  prevAvgVolumePerEffectiveDay: number;
  effectiveDailyVolumeGrowthPercent: number | null;
  kunjungan: MonthMetricComparison;
  ec: MonthMetricComparison;
  bd: MonthMetricComparison;
  volume: MonthMetricComparison;
  volumeKartonMtd: number;
  strikeRate: number;
  prevStrikeRate: number;
  dropSize: number;
  prevDropSize: number;
  bdRatio: number;
  pacingStatus: MonthPacingStatus;
}

export interface BrandCategoryMixRow {
  kategori: string;
  brandCount: number;
  currVolume: number;
  prevVolume: number;
  deltaVolume: number;
  growthPercent: number | null;
  sharePercent: number;
  prevSharePercent: number;
  shareDeltaPp: number;
  currOrderBd: number;
  currPotentialBd: number;
  currBd: number;
}

export interface BrandDailyCell {
  day: number;
  date: string | null;
  isWorkday: boolean;
  hasVisit: boolean;
  currVolume: number;
  prevVolume: number;
  deltaFromPrevEffectiveDay: number | null;
  growthFromPrevEffectiveDayPercent: number | null;
  deltaVsPrevMonthSameDay: number;
  growthVsPrevMonthSameDayPercent: number | null;
}

export interface MonthBrandDailyRow {
  urutan: number;
  brandId: string;
  kodeBrand: string;
  namaBrand: string;
  kategori: string;
  currVolume: number;
  prevVolume: number;
  deltaVolume: number;
  growthPercent: number | null;
  currEffectiveDays: number;
  prevEffectiveDays: number;
  gapEffectiveDays: number;
  currAvgPerEffectiveDay: number;
  prevAvgPerEffectiveDay: number;
  effectiveDailyGrowthPercent: number | null;
  sharePercent: number;
  prevSharePercent: number;
  shareDeltaPp: number;
  currOrderBd: number;
  prevOrderBd: number;
  currPotentialBd: number;
  currBd: number;
  currCalls: number;
  prevCalls: number;
  bdPercent: number;
  orderConversionPercent: number;
  dailyStats: {
    positiveDaysCount: number;
    negativeDaysCount: number;
    flatDaysCount: number;
    activeSellDaysCount: number;
    trendStatus: BrandDailyTrendStatus;
  };
  byDay: Record<number, BrandDailyCell>;
}

export interface MonthReportResponse {
  header: {
    year: number;
    month: number;
    monthLabel: string;
    prevYear: number;
    prevMonth: number;
    prevMonthLabel: string;
    cutoffDay: number;
    prevComparableCutoffDay: number;
    comparisonMode: MonthComparisonMode;
    daysInCurrentMonth: number;
    daysInPrevMonth: number;
    workdaysElapsed: number;
    workdaysRemaining: number;
    workdaysTotalMonth: number;
    prevWorkdaysComparable: number;
    currPeriodStart: string;
    currPeriodEnd: string;
    prevPeriodStart: string;
    prevPeriodEnd: string;
    ouKode?: string;
    districtId?: string;
    districtKode?: string;
    brandId?: string;
    selectedBrand?: BrandDropdownOption;
    hasVolumeTarget: boolean;
    activeDistrictsCount: number;
    packPerKarton: number;
    availableMonths: MonthAvailableOption[];
    availableBrands: BrandDropdownOption[];
  };
  summary: {
    kunjungan: MonthSummaryKpiMetric;
    ec: MonthSummaryKpiMetric;
    bd: MonthSummaryKpiMetric;
    volume: MonthSummaryKpiMetric;
    volumeKarton: MonthSummaryKpiMetric;
    effectiveDayGap: EffectiveDayGapSummary;
    quality: {
      currStrikeRate: number;
      prevStrikeRate: number;
      strikeRateDeltaPp: number;
      currDropSize: number;
      prevDropSize: number;
      dropSizeGrowthPercent: number | null;
      currBdRatio: number;
      prevBdRatio: number;
      bdRatioDeltaPp: number;
    };
  };
  dailyCurve: MonthDailyCurvePoint[];
  ouSummary: MonthOuSummaryRow[];
  districtRows: MonthDistrictBreakdownRow[];
  brandSummary: {
    categories: BrandCategoryMixRow[];
    rows: MonthBrandDailyRow[];
    dayHeaders: Array<{
      day: number;
      date: string;
      isWorkday: boolean;
      hasVisit: boolean;
      dayLabel: string;
    }>;
    totals: {
      currVolume: number;
      prevVolume: number;
      deltaVolume: number;
      growthPercent: number | null;
      currOrderBd: number;
      prevOrderBd: number;
      currPotentialBd: number;
      currBd: number;
    };
  };
}

const HARI_SHORT = ['', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatYmd(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function isMonSatWorkday(year: number, month: number, day: number): { isWorkday: boolean; isoDay: number } {
  const dt = new Date(Date.UTC(year, month - 1, day));
  const isoDay = ((dt.getUTCDay() + 6) % 7) + 1;
  return { isWorkday: isoDay >= 1 && isoDay <= 6, isoDay };
}

function getPacingStatus(projectedAchievementPercent: number, targetFullMonth: number): MonthPacingStatus {
  if (targetFullMonth <= 0) return 'NO_TARGET';
  if (projectedAchievementPercent >= 100) return 'ON_PACE';
  if (projectedAchievementPercent >= 85) return 'SLIGHTLY_BEHIND';
  return 'AT_RISK';
}

function buildSummaryKpiMetric(
  realisasiMtd: number,
  prevComparable: number,
  prevFullMonth: number,
  targetMtd: number,
  targetFullMonth: number,
  workdaysElapsed: number,
  workdaysRemaining: number,
  decimals = 0
): MonthSummaryKpiMetric {
  const factor = decimals > 0 ? Math.pow(10, decimals) : 1;
  const rnd = (v: number) => Math.round(v * factor) / factor;

  const dailyAvg = workdaysElapsed > 0 ? realisasiMtd / workdaysElapsed : 0;
  const projectedEndOfMonth = realisasiMtd + dailyAvg * workdaysRemaining;
  const achievementMtdPercent =
    targetMtd > 0 ? Math.round((realisasiMtd / targetMtd) * 1000) / 10 : 0;
  const projectedAchievementPercent =
    targetFullMonth > 0 ? Math.round((projectedEndOfMonth / targetFullMonth) * 1000) / 10 : 0;

  return {
    realisasiMtd: rnd(realisasiMtd),
    prevComparable: rnd(prevComparable),
    prevFullMonth: rnd(prevFullMonth),
    delta: rnd(realisasiMtd - prevComparable),
    growthPercent: computeGrowthPercent(realisasiMtd, prevComparable),
    targetMtd: rnd(targetMtd),
    achievementMtdPercent,
    targetFullMonth: rnd(targetFullMonth),
    dailyAvg: Math.round(dailyAvg * 10) / 10,
    projectedEndOfMonth: rnd(projectedEndOfMonth),
    projectedAchievementPercent,
    pacingStatus: getPacingStatus(projectedAchievementPercent, targetFullMonth),
  };
}

function buildMetricComparison(
  realisasiMtd: number,
  prevComparable: number,
  targetMtd: number,
  targetFullMonth: number,
  workdaysElapsed: number,
  workdaysRemaining: number
): MonthMetricComparison {
  const dailyAvg = workdaysElapsed > 0 ? realisasiMtd / workdaysElapsed : 0;
  const projectedEndOfMonth = Math.round(realisasiMtd + dailyAvg * workdaysRemaining);
  const achievementMtdPercent =
    targetMtd > 0 ? Math.round((realisasiMtd / targetMtd) * 1000) / 10 : 0;
  const projectedAchievementPercent =
    targetFullMonth > 0 ? Math.round((projectedEndOfMonth / targetFullMonth) * 1000) / 10 : 0;

  return {
    realisasiMtd: Math.round(realisasiMtd),
    prevComparable: Math.round(prevComparable),
    delta: Math.round(realisasiMtd - prevComparable),
    growthPercent: computeGrowthPercent(realisasiMtd, prevComparable),
    targetMtd: Math.round(targetMtd),
    achievementMtdPercent,
    targetFullMonth: Math.round(targetFullMonth),
    projectedEndOfMonth,
    projectedAchievementPercent,
  };
}

export class GetMonthReportUseCase {
  constructor(
    private readonly districtRepo: IDistrictRepository,
    private readonly targetRepo: ITargetRepository,
    private readonly brandRepo: IBrandRepository
  ) {}

  async execute(input: MonthReportInput): Promise<MonthReportResponse> {
    const jakartaNow = new Date(Date.now() + 7 * 3600 * 1000);
    const nowYear = jakartaNow.getUTCFullYear();
    const nowMonth = jakartaNow.getUTCMonth() + 1;
    const nowDay = jakartaNow.getUTCDate();

    const comparisonMode: MonthComparisonMode =
      input.comparisonMode === 'FULL_MONTH' ? 'FULL_MONTH' : 'SAME_DAY';
    const selectedBrandId =
      input.brandId && input.brandId !== 'all' ? input.brandId : undefined;

    // 1. Scope Conditions (non-date)
    const baseConditions: Prisma.Sql[] = [Prisma.sql`r.status = 'AKTIF'`];
    if (input.districtId && input.districtId !== 'all') {
      baseConditions.push(Prisma.sql`r.district_id = ${input.districtId}::uuid`);
    } else if (input.ouKode && input.ouKode !== 'all') {
      baseConditions.push(Prisma.sql`r.ou_kode = ${input.ouKode}`);
    } else if (input.ouKodeIn && input.ouKodeIn.length > 0) {
      baseConditions.push(Prisma.sql`r.ou_kode IN (${Prisma.join(input.ouKodeIn)})`);
    }
    const baseWhereSql = Prisma.sql`WHERE ${Prisma.join(baseConditions, ' AND ')}`;

    interface RawMonthOption {
      year: number;
      month: number;
      rows: number;
    }

    const rawAvailableMonths = await prisma.$queryRaw<RawMonthOption[]>(Prisma.sql`
      SELECT
        EXTRACT(YEAR FROM r.tgl_kunjungan)::int AS year,
        EXTRACT(MONTH FROM r.tgl_kunjungan)::int AS month,
        COUNT(*)::int AS rows
      FROM trx_rekap_harian r
      ${baseWhereSql}
      GROUP BY 1, 2
      ORDER BY 1 DESC, 2 DESC
    `);

    const availableMonths: MonthAvailableOption[] = rawAvailableMonths.map((m) => ({
      year: m.year,
      month: m.month,
      label: `${BULAN_LABELS_ID[m.month] || m.month} ${m.year}`,
      rows: m.rows,
    }));

    if (!availableMonths.some((m) => m.year === nowYear && m.month === nowMonth)) {
      availableMonths.unshift({
        year: nowYear,
        month: nowMonth,
        label: `${BULAN_LABELS_ID[nowMonth]} ${nowYear}`,
        rows: 0,
      });
    }

    // 2. Resolve Active Evaluation Month
    let year = input.year || 0;
    let month = input.month || 0;

    if (!year || !month) {
      const currOpt = availableMonths.find(
        (m) => m.year === nowYear && m.month === nowMonth && m.rows > 0
      );
      const latestPopulated = availableMonths.find((m) => m.rows > 0);
      if (currOpt) {
        year = currOpt.year;
        month = currOpt.month;
      } else if (latestPopulated) {
        year = latestPopulated.year;
        month = latestPopulated.month;
      } else {
        year = nowYear;
        month = nowMonth;
      }
    }

    const prevYear = month === 1 ? year - 1 : year;
    const prevMonth = month === 1 ? 12 : month - 1;

    const daysInCurrentMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const daysInPrevMonth = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

    const currStartStr = formatYmd(year, month, 1);
    const currMonthEndStr = formatYmd(year, month, daysInCurrentMonth);
    const prevStartStr = formatYmd(prevYear, prevMonth, 1);
    const prevFullEndStr = formatYmd(prevYear, prevMonth, daysInPrevMonth);

    let cutoffDay: number;
    const isCurrentCalendarMonth = year === nowYear && month === nowMonth;
    if (input.cutoffDay && input.cutoffDay >= 1) {
      cutoffDay = Math.min(Math.floor(input.cutoffDay), daysInCurrentMonth);
    } else if (isCurrentCalendarMonth) {
      cutoffDay = Math.min(nowDay, daysInCurrentMonth);
    } else {
      const maxDayRow = await prisma.$queryRaw<{ max_day: number | null }[]>(Prisma.sql`
        SELECT MAX(EXTRACT(DAY FROM r.tgl_kunjungan))::int AS max_day
        FROM trx_rekap_harian r
        ${baseWhereSql}
          AND r.tgl_kunjungan >= ${currStartStr}::date
          AND r.tgl_kunjungan <= ${currMonthEndStr}::date
      `);
      const maxDataDay = maxDayRow[0]?.max_day;
      cutoffDay = maxDataDay ? Math.min(maxDataDay, daysInCurrentMonth) : daysInCurrentMonth;
    }

    const prevComparableCutoffDay =
      comparisonMode === 'FULL_MONTH' ? daysInPrevMonth : Math.min(cutoffDay, daysInPrevMonth);

    const currMtdEndStr = formatYmd(year, month, cutoffDay);
    const prevCompEndStr = formatYmd(prevYear, prevMonth, prevComparableCutoffDay);

    const workdaysElapsed = countWorkdaysInRange(year, month, 1, cutoffDay);
    const workdaysRemaining = countWorkdaysInRange(year, month, cutoffDay + 1, daysInCurrentMonth);
    const workdaysTotalMonth = workdaysElapsed + workdaysRemaining;
    const prevWorkdaysComparable = countWorkdaysInRange(
      prevYear,
      prevMonth,
      1,
      prevComparableCutoffDay
    );

    // 3. Master Data
    let targetDistricts = await this.districtRepo.findAll({
      ouKode: input.ouKode && input.ouKode !== 'all' ? input.ouKode : undefined,
      ouKodeIn: input.ouKodeIn && input.ouKodeIn.length > 0 ? input.ouKodeIn : undefined,
      status: 'AKTIF',
    });

    let selectedDistrictKode: string | undefined;
    if (input.districtId && input.districtId !== 'all') {
      const specific = targetDistricts.find((d) => d.id === input.districtId);
      if (specific) {
        targetDistricts = [specific];
        selectedDistrictKode = specific.kode;
      }
    }

    const [allActiveTargets, allBrands, karyawanList, operationUnits] = await Promise.all([
      this.targetRepo.findAll({ status: 'AKTIF' }),
      this.brandRepo.findAll({ status: 'AKTIF' }),
      authBackendService.getKaryawanList(input.token),
      authBackendService.getOperationUnits(input.token),
    ]);

    const sortedAllBrands = [...allBrands].sort((a, b) => (a.urutan ?? 999) - (b.urutan ?? 999));
    const availableBrands: BrandDropdownOption[] = sortedAllBrands.map((b, idx) => ({
      id: b.id,
      kode: b.kode,
      nama: b.nama,
      kategori: b.kategori,
      urutan: b.urutan ?? idx + 1,
    }));

    const selectedBrandObj = selectedBrandId
      ? availableBrands.find((b) => b.id === selectedBrandId)
      : undefined;

    const karyawanMap = new Map(karyawanList.map((k) => [k.id, k]));
    const ouNameMap = new Map<string, string>();
    operationUnits.forEach((u) => {
      if (u.kode) ouNameMap.set(u.kode, u.nama);
    });

    // 4. Daily Targets
    const dailyTargetMap = new Map<number, MonthDailyCurveValues>();
    const districtTargetMtd = new Map<string, MonthDailyCurveValues>();
    const districtTargetFull = new Map<string, MonthDailyCurveValues>();

    targetDistricts.forEach((d) => {
      districtTargetMtd.set(d.id, { kunjungan: 0, ec: 0, bd: 0, volume: 0 });
      districtTargetFull.set(d.id, { kunjungan: 0, ec: 0, bd: 0, volume: 0 });
    });

    const totalTargetMtd = { kunjungan: 0, ec: 0, bd: 0, volume: 0 };
    const totalTargetFull = { kunjungan: 0, ec: 0, bd: 0, volume: 0 };

    for (let day = 1; day <= daysInCurrentMonth; day++) {
      const dt = new Date(Date.UTC(year, month - 1, day));
      const isoDay = ((dt.getUTCDay() + 6) % 7) + 1;
      const dayTargets: MonthDailyCurveValues = { kunjungan: 0, ec: 0, bd: 0, volume: 0 };

      if (isoDay >= 1 && isoDay <= 6) {
        for (const dist of targetDistricts) {
          const tCall = resolveDailyTarget(allActiveTargets, dist.id, dist.ouKode, 'KUNJUNGAN', dt, isoDay) || 0;
          const tEc = resolveDailyTarget(allActiveTargets, dist.id, dist.ouKode, 'EC', dt, isoDay) || 0;
          const tBd = resolveDailyTarget(allActiveTargets, dist.id, dist.ouKode, 'BD', dt, isoDay) || 0;
          const tVol = resolveDailyTarget(allActiveTargets, dist.id, dist.ouKode, 'VOLUME', dt, isoDay) || 0;

          dayTargets.kunjungan += tCall;
          dayTargets.ec += tEc;
          dayTargets.bd += tBd;
          dayTargets.volume += tVol;

          const df = districtTargetFull.get(dist.id)!;
          df.kunjungan += tCall;
          df.ec += tEc;
          df.bd += tBd;
          df.volume += tVol;

          totalTargetFull.kunjungan += tCall;
          totalTargetFull.ec += tEc;
          totalTargetFull.bd += tBd;
          totalTargetFull.volume += tVol;

          if (day <= cutoffDay) {
            const dm = districtTargetMtd.get(dist.id)!;
            dm.kunjungan += tCall;
            dm.ec += tEc;
            dm.bd += tBd;
            dm.volume += tVol;

            totalTargetMtd.kunjungan += tCall;
            totalTargetMtd.ec += tEc;
            totalTargetMtd.bd += tBd;
            totalTargetMtd.volume += tVol;
          }
        }
      }

      dailyTargetMap.set(day, dayTargets);
    }

    // 5. Query Realisasi from PostgreSQL
    interface RawDayAgg {
      period: 'CURR' | 'PREV';
      day: number;
      calls: number;
      ec: number;
      bd: number;
      volume: number;
      normal_records: number;
    }

    interface RawDistBucketAgg {
      district_id: string;
      bucket: 'CURR_MTD' | 'PREV_COMP' | 'PREV_FULL';
      calls: number;
      ec: number;
      bd: number;
      volume: number;
      normal_days: number;
      no_visit_days: number;
      final_days: number;
      draft_days: number;
    }

    interface RawBrandDailyRow {
      brand_id: string;
      period: 'CURR' | 'PREV';
      day: number;
      buy_volume: number;
      order_bd: number;
      potential_bd: number;
      bd_outlets: number;
    }

    interface RawSelectedBrandDay {
      period: 'CURR' | 'PREV';
      day: number;
      buy_volume: number;
    }

    interface RawSelectedBrandDist {
      district_id: string;
      bucket: 'CURR_MTD' | 'PREV_COMP';
      buy_volume: number;
      order_bd: number;
    }

    const [
      rawDailyAggs,
      rawDistAggs,
      rawBrandDailyRows,
      rawSelectedBrandDays,
      rawSelectedBrandDists,
    ] = await Promise.all([
      prisma.$queryRaw<RawDayAgg[]>(Prisma.sql`
        SELECT
          CASE WHEN r.tgl_kunjungan >= ${currStartStr}::date THEN 'CURR' ELSE 'PREV' END AS period,
          EXTRACT(DAY FROM r.tgl_kunjungan)::int AS day,
          COALESCE(SUM(r.jumlah_kunjungan), 0)::int AS calls,
          COALESCE(SUM(r.total_ec), 0)::int AS ec,
          COALESCE(SUM(r.bd_outlet), 0)::int AS bd,
          COALESCE(SUM(r.total_volume), 0)::float AS volume,
          COUNT(*) FILTER (WHERE r.jenis_rekap = 'NORMAL')::int AS normal_records
        FROM trx_rekap_harian r
        ${baseWhereSql}
          AND (
            (r.tgl_kunjungan >= ${currStartStr}::date AND r.tgl_kunjungan <= ${currMtdEndStr}::date)
            OR
            (r.tgl_kunjungan >= ${prevStartStr}::date AND r.tgl_kunjungan <= ${prevFullEndStr}::date)
          )
        GROUP BY 1, 2
        ORDER BY 2 ASC
      `),
      prisma.$queryRaw<RawDistBucketAgg[]>(Prisma.sql`
        SELECT
          r.district_id::text AS district_id,
          'CURR_MTD' AS bucket,
          COALESCE(SUM(r.jumlah_kunjungan), 0)::int AS calls,
          COALESCE(SUM(r.total_ec), 0)::int AS ec,
          COALESCE(SUM(r.bd_outlet), 0)::int AS bd,
          COALESCE(SUM(r.total_volume), 0)::float AS volume,
          COUNT(*) FILTER (WHERE r.jenis_rekap = 'NORMAL')::int AS normal_days,
          COUNT(*) FILTER (WHERE r.jenis_rekap = 'TIDAK_ADA_KUNJUNGAN')::int AS no_visit_days,
          COUNT(*) FILTER (WHERE r.status_rekap = 'FINAL')::int AS final_days,
          COUNT(*) FILTER (WHERE r.status_rekap = 'DRAFT')::int AS draft_days
        FROM trx_rekap_harian r
        ${baseWhereSql}
          AND r.tgl_kunjungan >= ${currStartStr}::date
          AND r.tgl_kunjungan <= ${currMtdEndStr}::date
        GROUP BY r.district_id

        UNION ALL

        SELECT
          r.district_id::text AS district_id,
          'PREV_COMP' AS bucket,
          COALESCE(SUM(r.jumlah_kunjungan), 0)::int AS calls,
          COALESCE(SUM(r.total_ec), 0)::int AS ec,
          COALESCE(SUM(r.bd_outlet), 0)::int AS bd,
          COALESCE(SUM(r.total_volume), 0)::float AS volume,
          COUNT(*) FILTER (WHERE r.jenis_rekap = 'NORMAL')::int AS normal_days,
          COUNT(*) FILTER (WHERE r.jenis_rekap = 'TIDAK_ADA_KUNJUNGAN')::int AS no_visit_days,
          COUNT(*) FILTER (WHERE r.status_rekap = 'FINAL')::int AS final_days,
          COUNT(*) FILTER (WHERE r.status_rekap = 'DRAFT')::int AS draft_days
        FROM trx_rekap_harian r
        ${baseWhereSql}
          AND r.tgl_kunjungan >= ${prevStartStr}::date
          AND r.tgl_kunjungan <= ${prevCompEndStr}::date
        GROUP BY r.district_id

        UNION ALL

        SELECT
          r.district_id::text AS district_id,
          'PREV_FULL' AS bucket,
          COALESCE(SUM(r.jumlah_kunjungan), 0)::int AS calls,
          COALESCE(SUM(r.total_ec), 0)::int AS ec,
          COALESCE(SUM(r.bd_outlet), 0)::int AS bd,
          COALESCE(SUM(r.total_volume), 0)::float AS volume,
          COUNT(*) FILTER (WHERE r.jenis_rekap = 'NORMAL')::int AS normal_days,
          COUNT(*) FILTER (WHERE r.jenis_rekap = 'TIDAK_ADA_KUNJUNGAN')::int AS no_visit_days,
          COUNT(*) FILTER (WHERE r.status_rekap = 'FINAL')::int AS final_days,
          COUNT(*) FILTER (WHERE r.status_rekap = 'DRAFT')::int AS draft_days
        FROM trx_rekap_harian r
        ${baseWhereSql}
          AND r.tgl_kunjungan >= ${prevStartStr}::date
          AND r.tgl_kunjungan <= ${prevFullEndStr}::date
        GROUP BY r.district_id
      `),
      prisma.$queryRaw<RawBrandDailyRow[]>(Prisma.sql`
        SELECT
          n.brand_id::text AS brand_id,
          CASE WHEN r.tgl_kunjungan >= ${currStartStr}::date THEN 'CURR' ELSE 'PREV' END AS period,
          EXTRACT(DAY FROM r.tgl_kunjungan)::int AS day,
          COALESCE(SUM(CASE WHEN UPPER(notasi.kode) = 'BUY' THEN n.nilai ELSE 0 END), 0)::float AS buy_volume,
          COALESCE(SUM(CASE WHEN UPPER(notasi.kode) IN ('SK', 'OOS', 'SB') THEN n.nilai ELSE 0 END), 0)::float AS order_bd,
          COALESCE(SUM(CASE WHEN UPPER(notasi.kode) IN ('SK', 'SL', 'OOS') THEN n.nilai ELSE 0 END), 0)::float AS potential_bd,
          COALESCE(SUM(CASE WHEN UPPER(notasi.kode) IN ('SK', 'SL', 'OOS', 'SD', 'SB') THEN n.nilai ELSE 0 END), 0)::float AS bd_outlets
        FROM trx_rekap_harian_nilai n
        JOIN trx_rekap_harian r ON r.id = n.rekap_id
        JOIN mst_notasi notasi ON notasi.id = n.notasi_id
        ${baseWhereSql}
          AND (
            (r.tgl_kunjungan >= ${currStartStr}::date AND r.tgl_kunjungan <= ${currMtdEndStr}::date)
            OR
            (r.tgl_kunjungan >= ${prevStartStr}::date AND r.tgl_kunjungan <= ${prevCompEndStr}::date)
          )
        GROUP BY 1, 2, 3
      `),
      selectedBrandId
        ? prisma.$queryRaw<RawSelectedBrandDay[]>(Prisma.sql`
            SELECT
              CASE WHEN r.tgl_kunjungan >= ${currStartStr}::date THEN 'CURR' ELSE 'PREV' END AS period,
              EXTRACT(DAY FROM r.tgl_kunjungan)::int AS day,
              COALESCE(SUM(n.nilai), 0)::float AS buy_volume
            FROM trx_rekap_harian_nilai n
            JOIN trx_rekap_harian r ON r.id = n.rekap_id
            JOIN mst_notasi notasi ON notasi.id = n.notasi_id
            ${baseWhereSql}
              AND n.brand_id = ${selectedBrandId}::uuid
              AND UPPER(notasi.kode) = 'BUY'
              AND (
                (r.tgl_kunjungan >= ${currStartStr}::date AND r.tgl_kunjungan <= ${currMtdEndStr}::date)
                OR
                (r.tgl_kunjungan >= ${prevStartStr}::date AND r.tgl_kunjungan <= ${prevFullEndStr}::date)
              )
            GROUP BY 1, 2
          `)
        : Promise.resolve([] as RawSelectedBrandDay[]),
      selectedBrandId
        ? prisma.$queryRaw<RawSelectedBrandDist[]>(Prisma.sql`
            SELECT
              r.district_id::text AS district_id,
              'CURR_MTD' AS bucket,
              COALESCE(SUM(CASE WHEN UPPER(notasi.kode) = 'BUY' THEN n.nilai ELSE 0 END), 0)::float AS buy_volume,
              COALESCE(SUM(CASE WHEN UPPER(notasi.kode) IN ('SK', 'OOS', 'SB') THEN n.nilai ELSE 0 END), 0)::float AS order_bd
            FROM trx_rekap_harian_nilai n
            JOIN trx_rekap_harian r ON r.id = n.rekap_id
            JOIN mst_notasi notasi ON notasi.id = n.notasi_id
            ${baseWhereSql}
              AND n.brand_id = ${selectedBrandId}::uuid
              AND UPPER(notasi.kode) IN ('BUY', 'SK', 'OOS', 'SB')
              AND r.tgl_kunjungan >= ${currStartStr}::date
              AND r.tgl_kunjungan <= ${currMtdEndStr}::date
            GROUP BY r.district_id

            UNION ALL

            SELECT
              r.district_id::text AS district_id,
              'PREV_COMP' AS bucket,
              COALESCE(SUM(CASE WHEN UPPER(notasi.kode) = 'BUY' THEN n.nilai ELSE 0 END), 0)::float AS buy_volume,
              COALESCE(SUM(CASE WHEN UPPER(notasi.kode) IN ('SK', 'OOS', 'SB') THEN n.nilai ELSE 0 END), 0)::float AS order_bd
            FROM trx_rekap_harian_nilai n
            JOIN trx_rekap_harian r ON r.id = n.rekap_id
            JOIN mst_notasi notasi ON notasi.id = n.notasi_id
            ${baseWhereSql}
              AND n.brand_id = ${selectedBrandId}::uuid
              AND UPPER(notasi.kode) IN ('BUY', 'SK', 'OOS', 'SB')
              AND r.tgl_kunjungan >= ${prevStartStr}::date
              AND r.tgl_kunjungan <= ${prevCompEndStr}::date
            GROUP BY r.district_id
          `)
        : Promise.resolve([] as RawSelectedBrandDist[]),
    ]);

    // 6. Track Effective Visit Dates & Build Daily Curve
    const currDailyByDay = new Map<number, MonthDailyCurveValues>();
    const prevDailyByDay = new Map<number, MonthDailyCurveValues>();
    const currVisitDaysSet = new Set<number>();
    const prevVisitDaysSet = new Set<number>();

    rawDailyAggs.forEach((row) => {
      const targetMap = row.period === 'CURR' ? currDailyByDay : prevDailyByDay;
      targetMap.set(row.day, {
        kunjungan: Number(row.calls) || 0,
        ec: Number(row.ec) || 0,
        bd: Number(row.bd) || 0,
        volume: Number(row.volume) || 0,
      });

      if ((Number(row.normal_records) || 0) > 0) {
        if (row.period === 'CURR' && row.day <= cutoffDay) {
          currVisitDaysSet.add(row.day);
        } else if (row.period === 'PREV' && row.day <= prevComparableCutoffDay) {
          prevVisitDaysSet.add(row.day);
        }
      }
    });

    // If single brand selected, replace daily volume in curve with selected brand BUY volume
    if (selectedBrandId) {
      const brandCurrDayMap = new Map<number, number>();
      const brandPrevDayMap = new Map<number, number>();
      rawSelectedBrandDays.forEach((row) => {
        if (row.period === 'CURR') brandCurrDayMap.set(row.day, Number(row.buy_volume) || 0);
        else brandPrevDayMap.set(row.day, Number(row.buy_volume) || 0);
      });

      for (let d = 1; d <= cutoffDay; d++) {
        const cur = currDailyByDay.get(d) || { kunjungan: 0, ec: 0, bd: 0, volume: 0 };
        cur.volume = brandCurrDayMap.get(d) || 0;
        currDailyByDay.set(d, cur);
      }
      for (let d = 1; d <= daysInPrevMonth; d++) {
        const prv = prevDailyByDay.get(d) || { kunjungan: 0, ec: 0, bd: 0, volume: 0 };
        prv.volume = brandPrevDayMap.get(d) || 0;
        prevDailyByDay.set(d, prv);
      }
    }

    const maxCurveDays = Math.max(daysInCurrentMonth, daysInPrevMonth);
    const dailyCurve: MonthDailyCurvePoint[] = [];

    const cumCurr: MonthDailyCurveValues = { kunjungan: 0, ec: 0, bd: 0, volume: 0 };
    const cumPrev: MonthDailyCurveValues = { kunjungan: 0, ec: 0, bd: 0, volume: 0 };
    const cumTarget: MonthDailyCurveValues = { kunjungan: 0, ec: 0, bd: 0, volume: 0 };

    const totalPrevComp = { kunjungan: 0, ec: 0, bd: 0, volume: 0 };
    const totalPrevFull = { kunjungan: 0, ec: 0, bd: 0, volume: 0 };

    for (let day = 1; day <= maxCurveDays; day++) {
      const cDay: MonthDailyCurveValues =
        day <= cutoffDay
          ? currDailyByDay.get(day) || { kunjungan: 0, ec: 0, bd: 0, volume: 0 }
          : { kunjungan: 0, ec: 0, bd: 0, volume: 0 };

      const pDay: MonthDailyCurveValues =
        day <= daysInPrevMonth
          ? prevDailyByDay.get(day) || { kunjungan: 0, ec: 0, bd: 0, volume: 0 }
          : { kunjungan: 0, ec: 0, bd: 0, volume: 0 };

      const tDay: MonthDailyCurveValues =
        day <= daysInCurrentMonth
          ? dailyTargetMap.get(day) || { kunjungan: 0, ec: 0, bd: 0, volume: 0 }
          : { kunjungan: 0, ec: 0, bd: 0, volume: 0 };

      if (day <= cutoffDay) {
        cumCurr.kunjungan += cDay.kunjungan;
        cumCurr.ec += cDay.ec;
        cumCurr.bd += cDay.bd;
        cumCurr.volume += cDay.volume;
      }

      if (day <= daysInPrevMonth) {
        cumPrev.kunjungan += pDay.kunjungan;
        cumPrev.ec += pDay.ec;
        cumPrev.bd += pDay.bd;
        cumPrev.volume += pDay.volume;

        totalPrevFull.kunjungan += pDay.kunjungan;
        totalPrevFull.ec += pDay.ec;
        totalPrevFull.bd += pDay.bd;
        totalPrevFull.volume += pDay.volume;

        if (day <= prevComparableCutoffDay) {
          totalPrevComp.kunjungan += pDay.kunjungan;
          totalPrevComp.ec += pDay.ec;
          totalPrevComp.bd += pDay.bd;
          totalPrevComp.volume += pDay.volume;
        }
      }

      if (day <= daysInCurrentMonth) {
        cumTarget.kunjungan += tDay.kunjungan;
        cumTarget.ec += tDay.ec;
        cumTarget.bd += tDay.bd;
        cumTarget.volume += tDay.volume;
      }

      const prevCurveStopDay =
        comparisonMode === 'FULL_MONTH' ? daysInPrevMonth : prevComparableCutoffDay;

      const workdayInfo =
        day <= daysInCurrentMonth ? isMonSatWorkday(year, month, day) : { isWorkday: false };

      dailyCurve.push({
        day,
        currDate: day <= daysInCurrentMonth ? formatYmd(year, month, day) : null,
        prevDate: day <= daysInPrevMonth ? formatYmd(prevYear, prevMonth, day) : null,
        isCurrWorkday: workdayInfo.isWorkday,
        hasCurrVisit: day <= cutoffDay && currVisitDaysSet.has(day),
        currDaily: cDay,
        currCumulative: day <= cutoffDay ? { ...cumCurr } : null,
        prevDaily: pDay,
        prevCumulative: day <= prevCurveStopDay ? { ...cumPrev } : null,
        targetCumulative: { ...cumTarget },
      });
    }

    const totalCurrMtd = { ...cumCurr };

    // 7. District Breakdown & OU Summary (including Effective Day Gap per district/branch)
    const distBucketMap = new Map<string, RawDistBucketAgg>();
    rawDistAggs.forEach((row) => {
      distBucketMap.set(`${row.district_id}_${row.bucket}`, row);
    });

    const selectedBrandDistMap = new Map<string, { volume: number; orderBd: number }>();
    if (selectedBrandId) {
      rawSelectedBrandDists.forEach((row) => {
        selectedBrandDistMap.set(`${row.district_id}_${row.bucket}`, {
          volume: Number(row.buy_volume) || 0,
          orderBd: Number(row.order_bd) || 0,
        });
      });
    }

    const ouAccMap = new Map<
      string,
      {
        ouKode: string;
        ouName: string;
        districtCount: number;
        normalDays: number;
        prevNormalDays: number;
        noVisitDays: number;
        currBrandOrderBd: number;
        prevBrandOrderBd: number;
        curr: MonthDailyCurveValues;
        prev: MonthDailyCurveValues;
        targetMtd: MonthDailyCurveValues;
        targetFull: MonthDailyCurveValues;
      }
    >();

    let totalCurrManDays = 0;
    let totalPrevManDays = 0;

    const districtRows: MonthDistrictBreakdownRow[] = targetDistricts.map((dist) => {
      const curr = distBucketMap.get(`${dist.id}_CURR_MTD`);
      const prev = distBucketMap.get(`${dist.id}_PREV_COMP`);
      const tMtd = districtTargetMtd.get(dist.id) || { kunjungan: 0, ec: 0, bd: 0, volume: 0 };
      const tFull = districtTargetFull.get(dist.id) || { kunjungan: 0, ec: 0, bd: 0, volume: 0 };

      const selCurr = selectedBrandDistMap.get(`${dist.id}_CURR_MTD`);
      const selPrev = selectedBrandDistMap.get(`${dist.id}_PREV_COMP`);

      const cCall = curr?.calls || 0;
      const cEc = curr?.ec || 0;
      const cBd = curr?.bd || 0;
      const cVol = selectedBrandId ? selCurr?.volume || 0 : curr?.volume || 0;

      const pCall = prev?.calls || 0;
      const pEc = prev?.ec || 0;
      const pBd = prev?.bd || 0;
      const pVol = selectedBrandId ? selPrev?.volume || 0 : prev?.volume || 0;

      const cBrandOrderBd = selCurr?.orderBd || 0;
      const pBrandOrderBd = selPrev?.orderBd || 0;

      const cEffDays = curr?.normal_days || 0;
      const pEffDays = prev?.normal_days || 0;
      totalCurrManDays += cEffDays;
      totalPrevManDays += pEffDays;

      const cAvgPerEff = cEffDays > 0 ? Math.round((cVol / cEffDays) * 10) / 10 : 0;
      const pAvgPerEff = pEffDays > 0 ? Math.round((pVol / pEffDays) * 10) / 10 : 0;

      const effVolTargetMtd = selectedBrandId ? 0 : tMtd.volume;
      const effVolTargetFull = selectedBrandId ? 0 : tFull.volume;

      const volumeMetric = buildMetricComparison(
        cVol,
        pVol,
        effVolTargetMtd,
        effVolTargetFull,
        workdaysElapsed,
        workdaysRemaining
      );

      const ouName = ouNameMap.get(dist.ouKode) || dist.ouKode;
      const karyawan = karyawanMap.get(dist.karyawanId);

      if (!ouAccMap.has(dist.ouKode)) {
        ouAccMap.set(dist.ouKode, {
          ouKode: dist.ouKode,
          ouName,
          districtCount: 0,
          normalDays: 0,
          prevNormalDays: 0,
          noVisitDays: 0,
          currBrandOrderBd: 0,
          prevBrandOrderBd: 0,
          curr: { kunjungan: 0, ec: 0, bd: 0, volume: 0 },
          prev: { kunjungan: 0, ec: 0, bd: 0, volume: 0 },
          targetMtd: { kunjungan: 0, ec: 0, bd: 0, volume: 0 },
          targetFull: { kunjungan: 0, ec: 0, bd: 0, volume: 0 },
        });
      }
      const ouAcc = ouAccMap.get(dist.ouKode)!;
      ouAcc.districtCount += 1;
      ouAcc.normalDays += cEffDays;
      ouAcc.prevNormalDays += pEffDays;
      ouAcc.noVisitDays += curr?.no_visit_days || 0;
      ouAcc.currBrandOrderBd += cBrandOrderBd;
      ouAcc.prevBrandOrderBd += pBrandOrderBd;
      ouAcc.curr.kunjungan += cCall;
      ouAcc.curr.ec += cEc;
      ouAcc.curr.bd += cBd;
      ouAcc.curr.volume += cVol;
      ouAcc.prev.kunjungan += pCall;
      ouAcc.prev.ec += pEc;
      ouAcc.prev.bd += pBd;
      ouAcc.prev.volume += pVol;
      ouAcc.targetMtd.kunjungan += tMtd.kunjungan;
      ouAcc.targetMtd.ec += tMtd.ec;
      ouAcc.targetMtd.bd += tMtd.bd;
      ouAcc.targetMtd.volume += effVolTargetMtd;
      ouAcc.targetFull.kunjungan += tFull.kunjungan;
      ouAcc.targetFull.ec += tFull.ec;
      ouAcc.targetFull.bd += tFull.bd;
      ouAcc.targetFull.volume += effVolTargetFull;

      const cDropDenom = selectedBrandId ? cBrandOrderBd : cEc;
      const pDropDenom = selectedBrandId ? pBrandOrderBd : pEc;

      return {
        districtId: dist.id,
        districtKode: dist.kode,
        ouKode: dist.ouKode,
        ouName,
        salesmanName: karyawan?.namaLengkap || 'Belum Ditugaskan',
        normalDays: cEffDays,
        prevNormalDays: pEffDays,
        gapEffectiveDays: cEffDays - pEffDays,
        noVisitDays: curr?.no_visit_days || 0,
        finalDays: curr?.final_days || 0,
        draftDays: curr?.draft_days || 0,
        currAvgVolumePerEffectiveDay: cAvgPerEff,
        prevAvgVolumePerEffectiveDay: pAvgPerEff,
        effectiveDailyVolumeGrowthPercent: computeGrowthPercent(cAvgPerEff, pAvgPerEff),
        kunjungan: buildMetricComparison(cCall, pCall, tMtd.kunjungan, tFull.kunjungan, workdaysElapsed, workdaysRemaining),
        ec: buildMetricComparison(cEc, pEc, tMtd.ec, tFull.ec, workdaysElapsed, workdaysRemaining),
        bd: buildMetricComparison(cBd, pBd, tMtd.bd, tFull.bd, workdaysElapsed, workdaysRemaining),
        volume: volumeMetric,
        volumeKartonMtd: Math.round((cVol / PACK_PER_KARTON) * 100) / 100,
        strikeRate: cCall > 0 ? Math.round((cEc / cCall) * 1000) / 10 : 0,
        prevStrikeRate: pCall > 0 ? Math.round((pEc / pCall) * 1000) / 10 : 0,
        dropSize: cDropDenom > 0 ? Math.round((cVol / cDropDenom) * 10) / 10 : 0,
        prevDropSize: pDropDenom > 0 ? Math.round((pVol / pDropDenom) * 10) / 10 : 0,
        bdRatio: cCall > 0 ? Math.round((cBd / cCall) * 1000) / 10 : 0,
        pacingStatus: getPacingStatus(volumeMetric.projectedAchievementPercent, effVolTargetFull),
      };
    });

    districtRows.sort((a, b) => {
      if (a.ouKode !== b.ouKode) return a.ouKode.localeCompare(b.ouKode);
      return a.districtKode.localeCompare(b.districtKode, undefined, { numeric: true });
    });

    const ouSummary: MonthOuSummaryRow[] = Array.from(ouAccMap.values())
      .map((ou) => {
        const volMetric = buildMetricComparison(
          ou.curr.volume,
          ou.prev.volume,
          ou.targetMtd.volume,
          ou.targetFull.volume,
          workdaysElapsed,
          workdaysRemaining
        );
        const cAvgPerEff =
          ou.normalDays > 0 ? Math.round((ou.curr.volume / ou.normalDays) * 10) / 10 : 0;
        const pAvgPerEff =
          ou.prevNormalDays > 0 ? Math.round((ou.prev.volume / ou.prevNormalDays) * 10) / 10 : 0;

        const cDropDenom = selectedBrandId ? ou.currBrandOrderBd : ou.curr.ec;
        const pDropDenom = selectedBrandId ? ou.prevBrandOrderBd : ou.prev.ec;

        return {
          ouKode: ou.ouKode,
          ouName: ou.ouName,
          districtCount: ou.districtCount,
          normalDays: ou.normalDays,
          prevNormalDays: ou.prevNormalDays,
          gapEffectiveDays: ou.normalDays - ou.prevNormalDays,
          noVisitDays: ou.noVisitDays,
          currAvgVolumePerEffectiveDay: cAvgPerEff,
          prevAvgVolumePerEffectiveDay: pAvgPerEff,
          effectiveDailyVolumeGrowthPercent: computeGrowthPercent(cAvgPerEff, pAvgPerEff),
          kunjungan: buildMetricComparison(
            ou.curr.kunjungan,
            ou.prev.kunjungan,
            ou.targetMtd.kunjungan,
            ou.targetFull.kunjungan,
            workdaysElapsed,
            workdaysRemaining
          ),
          ec: buildMetricComparison(
            ou.curr.ec,
            ou.prev.ec,
            ou.targetMtd.ec,
            ou.targetFull.ec,
            workdaysElapsed,
            workdaysRemaining
          ),
          bd: buildMetricComparison(
            ou.curr.bd,
            ou.prev.bd,
            ou.targetMtd.bd,
            ou.targetFull.bd,
            workdaysElapsed,
            workdaysRemaining
          ),
          volume: volMetric,
          volumeKartonMtd: Math.round((ou.curr.volume / PACK_PER_KARTON) * 100) / 100,
          strikeRate:
            ou.curr.kunjungan > 0 ? Math.round((ou.curr.ec / ou.curr.kunjungan) * 1000) / 10 : 0,
          prevStrikeRate:
            ou.prev.kunjungan > 0 ? Math.round((ou.prev.ec / ou.prev.kunjungan) * 1000) / 10 : 0,
          dropSize: cDropDenom > 0 ? Math.round((ou.curr.volume / cDropDenom) * 10) / 10 : 0,
          prevDropSize: pDropDenom > 0 ? Math.round((ou.prev.volume / pDropDenom) * 10) / 10 : 0,
          bdRatio:
            ou.curr.kunjungan > 0 ? Math.round((ou.curr.bd / ou.curr.kunjungan) * 1000) / 10 : 0,
          pacingStatus: getPacingStatus(volMetric.projectedAchievementPercent, ou.targetFull.volume),
        };
      })
      .sort((a, b) => b.volume.realisasiMtd - a.volume.realisasiMtd);

    // 8. Effective Workday Gap Summary (exact algebraic decomposition)
    const currEffectiveDays = currVisitDaysSet.size;
    const prevEffectiveDays = prevVisitDaysSet.size;
    const gapEffectiveDays = currEffectiveDays - prevEffectiveDays;
    const totalCurrVolumeRounded = Math.round(totalCurrMtd.volume);
    const totalPrevVolumeRounded = Math.round(totalPrevComp.volume);
    const totalGapVolume = totalCurrVolumeRounded - totalPrevVolumeRounded;

    const rawPrevAvgPerEff = prevEffectiveDays > 0 ? totalPrevComp.volume / prevEffectiveDays : 0;
    const currAvgPerEff =
      currEffectiveDays > 0 ? Math.round((totalCurrMtd.volume / currEffectiveDays) * 10) / 10 : 0;
    const prevAvgPerEff = Math.round(rawPrevAvgPerEff * 10) / 10;

    const currAvgPerManDay =
      totalCurrManDays > 0 ? Math.round((totalCurrMtd.volume / totalCurrManDays) * 10) / 10 : 0;
    const prevAvgPerManDay =
      totalPrevManDays > 0 ? Math.round((totalPrevComp.volume / totalPrevManDays) * 10) / 10 : 0;

    const totalGrowthPercent = computeGrowthPercent(totalCurrMtd.volume, totalPrevComp.volume);
    const effectiveDailyGrowthPercent = computeGrowthPercent(currAvgPerEff, prevAvgPerEff);
    const estimatedDayGapImpact = Math.round(gapEffectiveDays * rawPrevAvgPerEff);
    const performanceDeltaPack = totalGapVolume - estimatedDayGapImpact;

    const effectiveDayGap: EffectiveDayGapSummary = {
      currEffectiveDays,
      prevEffectiveDays,
      gapEffectiveDays,
      currManDays: totalCurrManDays,
      prevManDays: totalPrevManDays,
      gapManDays: totalCurrManDays - totalPrevManDays,
      currAvgPerManDay,
      prevAvgPerManDay,
      manDayGrowthPercent: computeGrowthPercent(currAvgPerManDay, prevAvgPerManDay),
      currCalendarWorkdays: workdaysElapsed,
      prevCalendarWorkdays: prevWorkdaysComparable,
      totalCurrVolume: totalCurrVolumeRounded,
      totalPrevVolume: totalPrevVolumeRounded,
      totalGapVolume,
      totalGrowthPercent,
      currAvgPerEffectiveDay: currAvgPerEff,
      prevAvgPerEffectiveDay: prevAvgPerEff,
      effectiveDailyDelta: Math.round((currAvgPerEff - prevAvgPerEff) * 10) / 10,
      effectiveDailyGrowthPercent,
      gapGrowthPercentPoints:
        effectiveDailyGrowthPercent !== null && totalGrowthPercent !== null
          ? Math.round((effectiveDailyGrowthPercent - totalGrowthPercent) * 10) / 10
          : null,
      estimatedDayGapImpact,
      performanceDeltaPack,
    };

    // 9. Build Brand Daily Matrix (15 Brands x Days 1..cutoffDay)
    const brandDayCurrMap = new Map<string, RawBrandDailyRow>();
    const brandDayPrevMap = new Map<string, RawBrandDailyRow>();
    const brandCurrTotals = new Map<
      string,
      { vol: number; orderBd: number; potentialBd: number; bd: number }
    >();
    const brandPrevTotals = new Map<string, { vol: number; orderBd: number }>();

    rawBrandDailyRows.forEach((row) => {
      if (row.period === 'CURR') {
        brandDayCurrMap.set(`${row.brand_id}_${row.day}`, row);
        const cur = brandCurrTotals.get(row.brand_id) || {
          vol: 0,
          orderBd: 0,
          potentialBd: 0,
          bd: 0,
        };
        cur.vol += Number(row.buy_volume) || 0;
        cur.orderBd += Number(row.order_bd) || 0;
        cur.potentialBd += Number(row.potential_bd) || 0;
        cur.bd += Number(row.bd_outlets) || 0;
        brandCurrTotals.set(row.brand_id, cur);
      } else {
        brandDayPrevMap.set(`${row.brand_id}_${row.day}`, row);
        const prv = brandPrevTotals.get(row.brand_id) || { vol: 0, orderBd: 0 };
        prv.vol += Number(row.buy_volume) || 0;
        prv.orderBd += Number(row.order_bd) || 0;
        brandPrevTotals.set(row.brand_id, prv);
      }
    });

    let allBrandsCurrVolTotal = 0;
    let allBrandsPrevVolTotal = 0;
    sortedAllBrands.forEach((b) => {
      allBrandsCurrVolTotal += brandCurrTotals.get(b.id)?.vol || 0;
      allBrandsPrevVolTotal += brandPrevTotals.get(b.id)?.vol || 0;
    });

    const catMap = new Map<
      string,
      {
        brandCount: number;
        currVolume: number;
        prevVolume: number;
        currOrderBd: number;
        currPotentialBd: number;
        currBd: number;
      }
    >();

    const brandsToEmit = selectedBrandId
      ? sortedAllBrands.filter((b) => b.id === selectedBrandId)
      : sortedAllBrands;

    const dayHeaders = Array.from({ length: cutoffDay }, (_, idx) => {
      const day = idx + 1;
      const { isWorkday, isoDay } = isMonSatWorkday(year, month, day);
      return {
        day,
        date: formatYmd(year, month, day),
        isWorkday,
        hasVisit: currVisitDaysSet.has(day),
        dayLabel: HARI_SHORT[isoDay] || '',
      };
    });

    let emittedCurrVolRaw = 0;
    let emittedPrevVolRaw = 0;
    let emittedCurrOrderBdRaw = 0;
    let emittedPrevOrderBdRaw = 0;
    let emittedCurrPotentialBdRaw = 0;
    let emittedCurrBdRaw = 0;

    const brandRows: MonthBrandDailyRow[] = brandsToEmit.map((b, idx) => {
      const cTot = brandCurrTotals.get(b.id) || { vol: 0, orderBd: 0, potentialBd: 0, bd: 0 };
      const pTot = brandPrevTotals.get(b.id) || { vol: 0, orderBd: 0 };

      emittedCurrVolRaw += cTot.vol;
      emittedPrevVolRaw += pTot.vol;
      emittedCurrOrderBdRaw += cTot.orderBd;
      emittedPrevOrderBdRaw += pTot.orderBd;
      emittedCurrPotentialBdRaw += cTot.potentialBd;
      emittedCurrBdRaw += cTot.bd;

      const currVol = Math.round(cTot.vol);
      const prevVol = Math.round(pTot.vol);
      const currOrderBd = Math.round(cTot.orderBd);
      const prevOrderBd = Math.round(pTot.orderBd);
      const currPotentialBd = Math.round(cTot.potentialBd);
      const currBd = Math.round(cTot.bd);

      const sharePercent =
        allBrandsCurrVolTotal > 0
          ? Math.round((currVol / allBrandsCurrVolTotal) * 1000) / 10
          : 0;
      const prevSharePercent =
        allBrandsPrevVolTotal > 0
          ? Math.round((prevVol / allBrandsPrevVolTotal) * 1000) / 10
          : 0;

      if (!catMap.has(b.kategori)) {
        catMap.set(b.kategori, {
          brandCount: 0,
          currVolume: 0,
          prevVolume: 0,
          currOrderBd: 0,
          currPotentialBd: 0,
          currBd: 0,
        });
      }
      const catAcc = catMap.get(b.kategori)!;
      catAcc.brandCount += 1;
      catAcc.currVolume += currVol;
      catAcc.prevVolume += prevVol;
      catAcc.currOrderBd += currOrderBd;
      catAcc.currPotentialBd += currPotentialBd;
      catAcc.currBd += currBd;

      const byDay: Record<number, BrandDailyCell> = {};
      let prevEffectiveDayVolume: number | null = null;
      let positiveDaysCount = 0;
      let negativeDaysCount = 0;
      let flatDaysCount = 0;
      let activeSellDaysCount = 0;

      for (let day = 1; day <= cutoffDay; day++) {
        const { isWorkday } = isMonSatWorkday(year, month, day);
        const hasVisit = currVisitDaysSet.has(day);
        const cRow = brandDayCurrMap.get(`${b.id}_${day}`);
        const pRow = brandDayPrevMap.get(`${b.id}_${day}`);

        const cDayVol = Math.round(Number(cRow?.buy_volume) || 0);
        const pDayVol = Math.round(Number(pRow?.buy_volume) || 0);
        if (cDayVol > 0) activeSellDaysCount++;

        let deltaFromPrevEff: number | null = null;
        let growthFromPrevEff: number | null = null;

        if (hasVisit) {
          if (prevEffectiveDayVolume !== null) {
            deltaFromPrevEff = cDayVol - prevEffectiveDayVolume;
            growthFromPrevEff = computeGrowthPercent(cDayVol, prevEffectiveDayVolume);
            if (deltaFromPrevEff > 0) positiveDaysCount++;
            else if (deltaFromPrevEff < 0) negativeDaysCount++;
            else flatDaysCount++;
          }
          prevEffectiveDayVolume = cDayVol;
        }

        byDay[day] = {
          day,
          date: formatYmd(year, month, day),
          isWorkday,
          hasVisit,
          currVolume: cDayVol,
          prevVolume: pDayVol,
          deltaFromPrevEffectiveDay: deltaFromPrevEff,
          growthFromPrevEffectiveDayPercent: growthFromPrevEff,
          deltaVsPrevMonthSameDay: cDayVol - pDayVol,
          growthVsPrevMonthSameDayPercent: computeGrowthPercent(cDayVol, pDayVol),
        };
      }

      const currAvgPerEffBrand =
        currEffectiveDays > 0 ? Math.round((currVol / currEffectiveDays) * 10) / 10 : 0;
      const prevAvgPerEffBrand =
        prevEffectiveDays > 0 ? Math.round((prevVol / prevEffectiveDays) * 10) / 10 : 0;
      const effDailyGrowthBrand = computeGrowthPercent(currAvgPerEffBrand, prevAvgPerEffBrand);

      let trendStatus: BrandDailyTrendStatus = 'TIDAK_ADA_DATA';
      if (currVol > 0 || prevVol > 0) {
        if ((effDailyGrowthBrand ?? 0) >= 5 && positiveDaysCount >= negativeDaysCount) {
          trendStatus = 'TUMBUH_KONSISTEN';
        } else if ((effDailyGrowthBrand ?? 0) <= -5 && negativeDaysCount >= positiveDaysCount) {
          trendStatus = 'MENURUN';
        } else {
          trendStatus = 'FLUKTUATIF';
        }
      }

      const bdPercent =
        totalCurrMtd.kunjungan > 0
          ? Math.min(100, Math.round((currBd / totalCurrMtd.kunjungan) * 1000) / 10)
          : 0;
      const orderConversionPercent =
        currPotentialBd > 0
          ? Math.min(100, Math.round((currOrderBd / currPotentialBd) * 1000) / 10)
          : 0;

      return {
        urutan: b.urutan ?? idx + 1,
        brandId: b.id,
        kodeBrand: b.kode,
        namaBrand: b.nama,
        kategori: b.kategori,
        currVolume: currVol,
        prevVolume: prevVol,
        deltaVolume: currVol - prevVol,
        growthPercent: computeGrowthPercent(currVol, prevVol),
        currEffectiveDays,
        prevEffectiveDays,
        gapEffectiveDays,
        currAvgPerEffectiveDay: currAvgPerEffBrand,
        prevAvgPerEffectiveDay: prevAvgPerEffBrand,
        effectiveDailyGrowthPercent: effDailyGrowthBrand,
        sharePercent,
        prevSharePercent,
        shareDeltaPp: Math.round((sharePercent - prevSharePercent) * 10) / 10,
        currOrderBd,
        prevOrderBd,
        currPotentialBd,
        currBd,
        currCalls: totalCurrMtd.kunjungan,
        prevCalls: totalPrevComp.kunjungan,
        bdPercent,
        orderConversionPercent,
        dailyStats: {
          positiveDaysCount,
          negativeDaysCount,
          flatDaysCount,
          activeSellDaysCount,
          trendStatus,
        },
        byDay,
      };
    });

    const categories: BrandCategoryMixRow[] = Array.from(catMap.entries())
      .map(([kategori, acc]) => {
        const sharePercent =
          allBrandsCurrVolTotal > 0
            ? Math.round((acc.currVolume / allBrandsCurrVolTotal) * 1000) / 10
            : 0;
        const prevSharePercent =
          allBrandsPrevVolTotal > 0
            ? Math.round((acc.prevVolume / allBrandsPrevVolTotal) * 1000) / 10
            : 0;
        return {
          kategori,
          brandCount: acc.brandCount,
          currVolume: acc.currVolume,
          prevVolume: acc.prevVolume,
          deltaVolume: acc.currVolume - acc.prevVolume,
          growthPercent: computeGrowthPercent(acc.currVolume, acc.prevVolume),
          sharePercent,
          prevSharePercent,
          shareDeltaPp: Math.round((sharePercent - prevSharePercent) * 10) / 10,
          currOrderBd: acc.currOrderBd,
          currPotentialBd: acc.currPotentialBd,
          currBd: acc.currBd,
        };
      })
      .sort((a, b) => b.currVolume - a.currVolume);

    // 10. Quality Ratios
    const emittedCurrVol = Math.round(emittedCurrVolRaw);
    const emittedPrevVol = Math.round(emittedPrevVolRaw);
    const emittedCurrOrderBd = Math.round(emittedCurrOrderBdRaw);
    const emittedPrevOrderBd = Math.round(emittedPrevOrderBdRaw);
    const emittedCurrPotentialBd = Math.round(emittedCurrPotentialBdRaw);
    const emittedCurrBd = Math.round(emittedCurrBdRaw);

    const currStrikeRate =
      totalCurrMtd.kunjungan > 0
        ? Math.round((totalCurrMtd.ec / totalCurrMtd.kunjungan) * 1000) / 10
        : 0;
    const prevStrikeRate =
      totalPrevComp.kunjungan > 0
        ? Math.round((totalPrevComp.ec / totalPrevComp.kunjungan) * 1000) / 10
        : 0;
    const qualityCurrDropDenom = selectedBrandId ? emittedCurrOrderBdRaw : totalCurrMtd.ec;
    const qualityPrevDropDenom = selectedBrandId ? emittedPrevOrderBdRaw : totalPrevComp.ec;
    const currDropSize =
      qualityCurrDropDenom > 0
        ? Math.round((totalCurrMtd.volume / qualityCurrDropDenom) * 10) / 10
        : 0;
    const prevDropSize =
      qualityPrevDropDenom > 0
        ? Math.round((totalPrevComp.volume / qualityPrevDropDenom) * 10) / 10
        : 0;
    const currBdRatio =
      totalCurrMtd.kunjungan > 0
        ? Math.round((totalCurrMtd.bd / totalCurrMtd.kunjungan) * 1000) / 10
        : 0;
    const prevBdRatio =
      totalPrevComp.kunjungan > 0
        ? Math.round((totalPrevComp.bd / totalPrevComp.kunjungan) * 1000) / 10
        : 0;

    const summaryVolTargetMtd = selectedBrandId ? 0 : totalTargetMtd.volume;
    const summaryVolTargetFull = selectedBrandId ? 0 : totalTargetFull.volume;

    return {
      header: {
        year,
        month,
        monthLabel: `${BULAN_LABELS_ID[month] || month} ${year}`,
        prevYear,
        prevMonth,
        prevMonthLabel: `${BULAN_LABELS_ID[prevMonth] || prevMonth} ${prevYear}`,
        cutoffDay,
        prevComparableCutoffDay,
        comparisonMode,
        daysInCurrentMonth,
        daysInPrevMonth,
        workdaysElapsed,
        workdaysRemaining,
        workdaysTotalMonth,
        prevWorkdaysComparable,
        currPeriodStart: currStartStr,
        currPeriodEnd: currMtdEndStr,
        prevPeriodStart: prevStartStr,
        prevPeriodEnd: prevCompEndStr,
        ouKode: input.ouKode && input.ouKode !== 'all' ? input.ouKode : undefined,
        districtId: input.districtId && input.districtId !== 'all' ? input.districtId : undefined,
        districtKode: selectedDistrictKode,
        brandId: selectedBrandId,
        selectedBrand: selectedBrandObj,
        hasVolumeTarget: !selectedBrandId,
        activeDistrictsCount: targetDistricts.length,
        packPerKarton: PACK_PER_KARTON,
        availableMonths,
        availableBrands,
      },
      summary: {
        kunjungan: buildSummaryKpiMetric(
          totalCurrMtd.kunjungan,
          totalPrevComp.kunjungan,
          totalPrevFull.kunjungan,
          totalTargetMtd.kunjungan,
          totalTargetFull.kunjungan,
          workdaysElapsed,
          workdaysRemaining
        ),
        ec: buildSummaryKpiMetric(
          totalCurrMtd.ec,
          totalPrevComp.ec,
          totalPrevFull.ec,
          totalTargetMtd.ec,
          totalTargetFull.ec,
          workdaysElapsed,
          workdaysRemaining
        ),
        bd: buildSummaryKpiMetric(
          totalCurrMtd.bd,
          totalPrevComp.bd,
          totalPrevFull.bd,
          totalTargetMtd.bd,
          totalTargetFull.bd,
          workdaysElapsed,
          workdaysRemaining
        ),
        volume: buildSummaryKpiMetric(
          totalCurrMtd.volume,
          totalPrevComp.volume,
          totalPrevFull.volume,
          summaryVolTargetMtd,
          summaryVolTargetFull,
          workdaysElapsed,
          workdaysRemaining
        ),
        volumeKarton: buildSummaryKpiMetric(
          totalCurrMtd.volume / PACK_PER_KARTON,
          totalPrevComp.volume / PACK_PER_KARTON,
          totalPrevFull.volume / PACK_PER_KARTON,
          summaryVolTargetMtd / PACK_PER_KARTON,
          summaryVolTargetFull / PACK_PER_KARTON,
          workdaysElapsed,
          workdaysRemaining,
          2
        ),
        effectiveDayGap,
        quality: {
          currStrikeRate,
          prevStrikeRate,
          strikeRateDeltaPp: Math.round((currStrikeRate - prevStrikeRate) * 10) / 10,
          currDropSize,
          prevDropSize,
          dropSizeGrowthPercent: computeGrowthPercent(currDropSize, prevDropSize),
          currBdRatio,
          prevBdRatio,
          bdRatioDeltaPp: Math.round((currBdRatio - prevBdRatio) * 10) / 10,
        },
      },
      dailyCurve,
      ouSummary,
      districtRows,
      brandSummary: {
        categories,
        rows: brandRows,
        dayHeaders,
        totals: {
          currVolume: emittedCurrVol,
          prevVolume: emittedPrevVol,
          deltaVolume: emittedCurrVol - emittedPrevVol,
          growthPercent: computeGrowthPercent(emittedCurrVol, emittedPrevVol),
          currOrderBd: emittedCurrOrderBd,
          prevOrderBd: emittedPrevOrderBd,
          currPotentialBd: emittedCurrPotentialBd,
          currBd: emittedCurrBd,
        },
      },
    };
  }
}
