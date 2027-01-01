import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/constants/theme';

/** くり返しで作った記録の、期間と件数 */
export function RepeatInfo({ range }: { range: string }) {
  return (
    <View style={styles.box}>
      <AppText variant="label" style={styles.text}>
        毎月のくり返し
      </AppText>
      <AppText color="body" style={styles.text}>
        {range}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    paddingVertical: 5,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
    backgroundColor: colors.selected,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.xs,
  },
  text: { fontSize: 13 },
});
