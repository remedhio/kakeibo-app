import { Life } from '@/components/simulation/Life';
import { SimulationScreen } from '@/components/simulation/SimulationScreen';

export default function LifeScreen() {
  return <SimulationScreen current="life">{(props) => <Life {...props} />}</SimulationScreen>;
}
