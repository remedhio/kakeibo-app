import { Investing } from '@/components/simulation/Investing';
import { SimulationScreen } from '@/components/simulation/SimulationScreen';

export default function InvestScreen() {
  return <SimulationScreen current="invest">{(props) => <Investing {...props} />}</SimulationScreen>;
}
