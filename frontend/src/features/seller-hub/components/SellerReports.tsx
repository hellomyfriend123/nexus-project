import SellerCharts from './SellerCharts';
import { sellerChartsMock, sellerSalesPeriods } from '../services/sellerCharts.mock';

export default function SellerReports() {
  return <main className="sd-dashboard"><SellerCharts data={sellerChartsMock} periods={sellerSalesPeriods} demo /></main>;
}
