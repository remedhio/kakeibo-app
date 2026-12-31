import { StyleSheet } from 'react-native';
import { layout } from '@/constants/theme';
import { goBack } from '@/lib/navigation';
import { Icon } from './Icon';
import { Tap } from './Tap';

export function BackButton() {
  return (
    <Tap label="戻る" onPress={goBack} style={styles.button}>
      <Icon name="chevronLeft" />
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    marginLeft: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
