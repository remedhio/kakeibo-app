import { Household } from '@/components/simulation/Household';
import { SimulationScreen } from '@/components/simulation/SimulationScreen';

export default function FutureScreen() {
  return <SimulationScreen current="future">{(props) => <Household {...props} />}</SimulationScreen>;
}
