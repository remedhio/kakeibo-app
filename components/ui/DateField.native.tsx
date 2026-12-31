import { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { colors, fonts, layout, radius, spacing, typography } from '@/constants/theme';
import { formatDay, toISODate } from '@/lib/format';

export type DateFieldProps = {
  /** 読み上げ用の名前。見える見出しは、使う側で置く */
  label: string;
  value: Date;
  onChange: (date: Date) => void;
  height?: number;
};

export function DateField({ label, value, onChange, height = layout.touchTarget }: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  const openPicker = () => {
    setDraft(value);
    setOpen(true);
  };

  const onPickerChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') {
      setOpen(false);
      if (event.type === 'set' && date) onChange(date);
      return;
    }
    if (date) setDraft(date);
  };

  const confirmIos = () => {
    onChange(draft);
    setOpen(false);
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={openPicker}
        style={[styles.field, { minHeight: height }]}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDay(toISODate(value))}`}>
        <Text style={styles.fieldText}>{formatDay(toISODate(value))}</Text>
      </Pressable>
      {open && Platform.OS === 'android' ? (
        <DateTimePicker value={value} mode="date" display="default" onChange={onPickerChange} />
      ) : null}
      {open && Platform.OS === 'ios' ? (
        <Modal transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <Pressable style={styles.modalOverlay} onPress={() => setOpen(false)}>
            <Pressable style={styles.modalSheet} onPress={(e) => e.stopPropagation()}>
              <DateTimePicker value={draft} mode="date" display="spinner" onChange={onPickerChange} />
              <TouchableOpacity onPress={confirmIos} style={styles.doneBtn} accessibilityRole="button" accessibilityLabel="日付を確定">
                <Text style={styles.doneText}>完了</Text>
              </TouchableOpacity>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 0 },
  field: {
    borderWidth: 1,
    borderColor: colors.inputLine,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.base,
    justifyContent: 'center',
  },
  fieldText: {
    fontFamily: fonts.sans,
    fontSize: typography.input.fontSize,
    color: colors.ink,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.surface,
    padding: spacing.base,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  doneBtn: {
    alignSelf: 'flex-end',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.base,
    minHeight: layout.touchTarget,
    justifyContent: 'center',
  },
  doneText: {
    fontFamily: fonts.sans,
    fontSize: typography.button.fontSize,
    fontWeight: '600',
    color: colors.ink,
  },
});
