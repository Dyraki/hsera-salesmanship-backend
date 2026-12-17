import { Prisma } from '@prisma/client';
import { prisma } from '../../../infrastructure/database/prisma';
import { IDistrictRepository } from '../../../domain/repositories/IDistrictRepository';
import { AppError } from '../../../domain/errors/AppError';
import {
  authBackendService,
  KaryawanRef,
  OperationUnitRef,
} from '../../../infrastructure/services/AuthBackendServiceClient';

export interface ExportSkuSalesDetailInput {
  startDate?: string;
  endDate?: string;
  ouKode?: string;
  ouKodeIn?: string[];
  districtId?: string;
  token?: string;
}

export interface SkuSalesExportRow {
  no: number;
  tanggal: string;
  namaSales: string;
  nik: string;
  operationUnit: string;
  kodeBrand: string;
  namaBrand: string;
  qty: number;
}

export interface SkuSalesExportResponse {
  header: {
    startDate: string;
    endDate: string;
    ouKode?: string;
    ouName?: string;
    districtId?: string;
    districtKode?: string;
    statusRekap: 'FINAL';
    totalRows: number;
    totalQty: number;
  };
  rows: SkuSalesExportRow[];
}

export interface RawSkuExportQueryRow {
  tanggal: string;
  karyawanId: string;
  ouKode: string;
  kodeBrand: string;
  namaBrand: string;
  qty: number;
}

export interface SkuExportDependencies {
  queryRaw?: (sql: Prisma.Sql) => Promise<RawSkuExportQueryRow[]>;
  getKaryawanList?: (token?: string) => Promise<KaryawanRef[]>;
  getOperationUnits?: (token?: string) => Promise<OperationUnitRef[]>;
}

const MAX_EXPORT_RANGE_DAYS = 93;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Memastikan string YYYY-MM-DD merepresentasikan tanggal kalender UTC yang valid.
 */
function parseStrictDateUtc(dateStr: string): Date | null {
  if (!DATE_PATTERN.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt;
}

/**
 * Export detail penjualan SKU (notasi BUY, status_rekap FINAL) per baris record Form Callsheet Harian.
 */
export class ExportSkuSalesDetailUseCase {
  constructor(
    private readonly districtRepo: IDistrictRepository,
    private readonly deps: SkuExportDependencies = {}
  ) {}

  async execute(input: ExportSkuSalesDetailInput): Promise<SkuSalesExportResponse> {
    const startDateStr = (input.startDate || '').trim();
    const endDateStr = (input.endDate || '').trim();

    if (!startDateStr || !endDateStr) {
      throw AppError.badRequest('Parameter startDate dan endDate wajib diisi.');
    }

    const startDate = parseStrictDateUtc(startDateStr);
    const endDate = parseStrictDateUtc(endDateStr);
    if (!startDate || !endDate) {
      throw AppError.badRequest('Format tanggal tidak valid. Gunakan format YYYY-MM-DD.');
    }

    if (startDate.getTime() > endDate.getTime()) {
      throw AppError.badRequest('Tanggal mulai tidak boleh lebih besar dari tanggal selesai.');
    }

    const totalDays = Math.floor((endDate.getTime() - startDate.getTime()) / 86400000) + 1;
    if (totalDays > MAX_EXPORT_RANGE_DAYS) {
      throw AppError.badRequest(
        `Rentang tanggal maksimal ${MAX_EXPORT_RANGE_DAYS} hari per sekali ekspor.`
      );
    }

    const conditions: Prisma.Sql[] = [
      Prisma.sql`r.status = 'AKTIF'`,
      Prisma.sql`n.status = 'AKTIF'`,
      Prisma.sql`notasi.kode = 'BUY'`,
      Prisma.sql`r.status_rekap = 'FINAL'`,
      Prisma.sql`n.nilai > 0`,
      Prisma.sql`r.tgl_kunjungan >= ${startDateStr}::date`,
      Prisma.sql`r.tgl_kunjungan <= ${endDateStr}::date`,
    ];

    if (input.districtId) {
      conditions.push(Prisma.sql`r.district_id = ${input.districtId}::uuid`);
    } else if (input.ouKode && input.ouKode !== 'all') {
      conditions.push(Prisma.sql`r.ou_kode = ${input.ouKode}`);
    } else if (input.ouKodeIn && input.ouKodeIn.length > 0) {
      conditions.push(Prisma.sql`r.ou_kode IN (${Prisma.join(input.ouKodeIn)})`);
    }

    const whereSql = Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;
    const sqlQuery = Prisma.sql`
      SELECT
        TO_CHAR(r.tgl_kunjungan, 'YYYY-MM-DD') as "tanggal",
        r.karyawan_id as "karyawanId",
        r.ou_kode as "ouKode",
        b.kode as "kodeBrand",
        b.nama as "namaBrand",
        n.nilai::float as "qty"
      FROM trx_rekap_harian r
      JOIN trx_rekap_harian_nilai n ON n.rekap_id = r.id
      JOIN mst_notasi notasi ON notasi.id = n.notasi_id
      JOIN mst_brand b ON b.id = n.brand_id
      JOIN mst_district d ON d.id = r.district_id
      ${whereSql}
      ORDER BY r.tgl_kunjungan ASC, r.ou_kode ASC, d.kode ASC, b.urutan ASC;
    `;

    const runQuery =
      this.deps.queryRaw ||
      ((q: Prisma.Sql) => prisma.$queryRaw<RawSkuExportQueryRow[]>(q));
    const fetchKaryawan =
      this.deps.getKaryawanList ||
      ((token?: string) => authBackendService.getKaryawanList(token, { includeInactive: true }));
    const fetchOus =
      this.deps.getOperationUnits ||
      ((token?: string) => authBackendService.getOperationUnits(token));

    const [rawRows, karyawanList, ouList, districtItem] = await Promise.all([
      runQuery(sqlQuery),
      fetchKaryawan(input.token),
      fetchOus(input.token),
      input.districtId ? this.districtRepo.findById(input.districtId) : Promise.resolve(null),
    ]);

    const karyawanMap = new Map<string, KaryawanRef>();
    karyawanList.forEach((k) => {
      if (k.id) karyawanMap.set(k.id, k);
    });

    const ouMap = new Map<string, OperationUnitRef>();
    ouList.forEach((u) => {
      if (u.kode) ouMap.set(u.kode, u);
    });

    let totalQty = 0;
    const rows: SkuSalesExportRow[] = rawRows.map((item, idx) => {
      const karyawan = karyawanMap.get(item.karyawanId);
      const unit = ouMap.get(item.ouKode);
      const qty = Number(item.qty) || 0;
      totalQty += qty;

      return {
        no: idx + 1,
        tanggal: item.tanggal,
        namaSales: karyawan?.namaLengkap || item.karyawanId || '-',
        nik: karyawan?.nip || karyawan?.employeeNumber || '-',
        operationUnit: unit?.nama || item.ouKode || '-',
        kodeBrand: item.kodeBrand,
        namaBrand: item.namaBrand,
        qty,
      };
    });

    const selectedOu = input.ouKode && input.ouKode !== 'all' ? ouMap.get(input.ouKode) : undefined;

    return {
      header: {
        startDate: startDateStr,
        endDate: endDateStr,
        ouKode: input.ouKode,
        ouName: selectedOu?.nama,
        districtId: input.districtId,
        districtKode: districtItem?.kode,
        statusRekap: 'FINAL',
        totalRows: rows.length,
        totalQty,
      },
      rows,
    };
  }
}
