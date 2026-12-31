import { StyleSheet, View } from 'react-native';
import { colors, radius } from '@/constants/theme';
import { AppText } from './AppText';
import { CategoryTile } from './CategoryMark';
import { Tap } from './Tap';

type Props = {
  parents: { id: string; name: string }[];
  value: string | null;
  onChange: (id: string) => void;
  /** 選んだ子カテゴリの親。点を付けて、ほかの親を開いていても分かるようにする */
  ownerId?: string | null;
};

export function ParentTabs({ parents, value, onChange, ownerId }: Props) {
  return (
    <View style={styles.row}>
      {parents.map((parent) => {
        const open = parent.id === value;
        const owner = parent.id === ownerId;
        return (
          <Tap
            key={parent.id}
            onPress={() => onChange(parent.id)}
            selected={open}
            label={owner ? `${parent.name}（選択中）` : parent.name}
            style={[styles.tab, open && styles.tabOpen]}>
            <CategoryTile name={parent.name} />
            <View style={styles.name}>
              <AppText variant="label" numberOfLines={1} style={styles.nameText}>
                {parent.name}
              </AppText>
              {owner ? <View style={styles.dot} /> : null}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  tab: {
    flex: 1,
    minWidth: 0,
    height: 60,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.inner,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  tabOpen: { borderColor: colors.ink, backgroundColor: colors.selected },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  nameText: { fontSize: 13, lineHeight: 18, flexShrink: 1 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ink },
});
