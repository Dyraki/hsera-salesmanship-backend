import { Router } from 'express';
import { ReportController } from '../controllers/ReportController';
import { AuthMiddleware } from '../middlewares/AuthMiddleware';
import { AclMiddleware } from '../middlewares/AclMiddleware';
import { SYSTEM_MENU_IDS, SALESMANSHIP_DISTRICT_READ_MENUS } from '../../domain/constants/MenuConstants';

const router = Router();

router.use(AuthMiddleware);

router.get(
  '/weekly-district',
  AclMiddleware(SYSTEM_MENU_IDS.REPORT_WEEKLY_DISTRICT, 1),
  ReportController.getWeeklyDistrictReport
);

router.get(
  '/available-weeks',
  AclMiddleware(SALESMANSHIP_DISTRICT_READ_MENUS, 1),
  ReportController.getAvailableWeeks
);

router.get(
  '/sku-sales',
  AclMiddleware(SYSTEM_MENU_IDS.REPORT_SKU, 1),
  ReportController.getSkuSalesReport
);

router.get(
  '/sku-sales/export',
  AclMiddleware(SYSTEM_MENU_IDS.REPORT_SKU, 1),
  ReportController.exportSkuSalesDetail
);

router.get(
  '/kpi-tracking',
  AclMiddleware(SYSTEM_MENU_IDS.REPORT_KPI, 1),
  ReportController.getKpiReport
);

router.get(
  '/notation',
  AclMiddleware(SYSTEM_MENU_IDS.REPORT_NOTASI, 1),
  ReportController.getNotationReport
);

router.get(
  '/month',
  AclMiddleware(SYSTEM_MENU_IDS.REPORT_MONTH, 1),
  ReportController.getMonthReport
);

export default router;
