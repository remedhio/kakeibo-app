import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { router } from 'expo-router';
import { AppText, Button, ConfirmDialog, ErrorState, Icon, LoadingState, Notice, Screen, Tap } from '@/components/ui';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/useIsCompact';
import { useRecordAverages } from '@/hooks/useRecordAverages';
import { failureMessage } from '@/lib/errors';
import { EMPTY_PLAN, isSameData, type PlanData } from '@/lib/simulation/planData';
import type { SaveStatus } from '@/lib/simulation/planSync';
import type { RecordAverages } from '@/lib/simulation/records';
import { useSimulationPlan } from '@/providers/SimulationPlanProvider';
import { cardStyle } from './parts';

const PAGES = [
  { route: 'future', label: '家計全体' },
  { route: 'invest', label: '資産運用' },
  { route: 'life', label: 'ライフプラン' },
] as const;

export type SimulationProps = {
  plan: PlanData;
  /** 条件の1つの画面分を、一部だけ変える */
  edit: <K extends 'shared' | 'household' | 'investing' | 'life'>(section: K, patch: Partial<PlanData[K]>) => void;
  averages: RecordAverages;
  /** 条件の入力欄を入れる枠。保存の状態と「すべて消す」が付く */
  conditions: (title: string, rows: ReactNode, note?: string) => ReactNode;
};

type Props = {
  current: (typeof PAGES)[number]['route'];
  children: (props: SimulationProps) => ReactNode;
};

/** 「将来の見通し」の画面の枠。条件と記録を読み込めてから、中身を出す */
export function SimulationScreen({ current, children }: Props) {
  const wide = useIsWide();
  const { load, plan, save, sync } = useSimulationPlan(useIsFocused());
  const averages = useRecordAverages();

  const edit: SimulationProps['edit'] = (section, patch) =>
    sync?.edit((before) => ({ ...before, [section]: { ...before[section], ...patch } }));

  let content: ReactNode;
  if (load.kind === 'error' || averages.isError) {
    content = (
      <ErrorState
        message={
          load.kind === 'error' ? failureMessage('条件を読み込めませんでした', load.error) : '記録を読み込めませんでした'
        }
        onRetry={() => {
          if (load.kind === 'error') sync?.load();
          if (averages.isError) averages.retry();
        }}
      />
    );
  } else if (load.kind === 'loading' || !averages.data) {
    content = <LoadingState />;
  } else {
    const conditions: SimulationProps['conditions'] = (title, rows, note) => (
      <View style={[cardStyle, styles.conditions]}>
        <View style={{ marginBottom: 10 }}>
          <AppText variant="section" heading={2}>
            {title}
          </AppText>
          {note ? (
            <AppText color="body" style={styles.small}>
              {note}
            </AppText>
          ) : null}
          <SaveNote save={save} onRetry={() => sync?.flush()} />
        </View>
        {rows}
        {isSameData(plan, EMPTY_PLAN) ? null : <ClearAll onClear={async () => sync?.removeAll()} />}
      </View>
    );
    content = (
      <>
        {save.kind === 'conflict' ? (
          <Conflict onUseOther={() => sync?.useOther()} onOverwrite={() => sync?.overwriteOther()} />
        ) : null}
        {children({ plan, edit, averages: averages.data, conditions })}
      </>
    );
  }

  return (
    <Screen title="将来の見通し" left={<HomeButton />} fluid>
      <View role="navigation" aria-label="将来の見通し" style={[styles.pages, wide && styles.pagesWide]}>
        {PAGES.map(({ route, label }) => {
          const on = route === current;
          return (
            <Tap
              key={route}
              label={label}
              aria-current={on ? 'page' : undefined}
              onPress={() => router.navigate(`/(tabs)/${route}`)}
              style={[styles.page, on && { backgroundColor: colors.ink }]}>
              <AppText variant="label" color={on ? 'onInk' : 'ink'}>
                {label}
              </AppText>
            </Tap>
          );
        })}
      </View>
      {content}
    </Screen>
  );
}

function HomeButton() {
  return (
    <Tap label="ホームに戻る" onPress={() => router.navigate('/(tabs)')} style={styles.home}>
      <Icon name="chevronLeft" />
    </Tap>
  );
}

const SAVE_NOTES: Record<Exclude<SaveStatus['kind'], 'error'>, string> = {
  idle: '入れた内容は自動で保存し、スマホとPCで同じ条件を使います。見られるのは本人だけです。',
  saving: '保存しています',
  saved: '保存しました。スマホとPCで同じ条件を使います。',
  conflict: 'まだ保存していません',
};

function SaveNote({ save, onRetry }: { save: SaveStatus; onRetry: () => void }) {
  if (save.kind === 'error') {
    return (
      <View style={{ gap: spacing.xs }}>
        <Notice
          message={`${failureMessage('保存できませんでした', save.error)}入れた内容はこの画面に残っています。`}
        />
        <Button title="もう一度保存" variant="secondary" onPress={onRetry} style={{ alignSelf: 'flex-start' }} />
      </View>
    );
  }
  return (
    <AppText role="status" color="body" style={styles.small}>
      {SAVE_NOTES[save.kind]}
    </AppText>
  );
}

function Conflict({ onUseOther, onOverwrite }: { onUseOther: () => void; onOverwrite: () => void }) {
  return (
    <View role="alert" style={[cardStyle, { borderColor: colors.ink }]}>
      <AppText variant="section" heading={2} strong>
        ほかの端末で変更されています
      </AppText>
      <AppText color="body" style={{ marginTop: 6, marginBottom: 14 }}>
        この端末で入れた内容は、まだ保存していません。どちらを使うか選んでください。選ばなかったほうの内容は消えます。
      </AppText>
      <View style={{ gap: spacing.xs }}>
        <Button title="ほかの端末の内容を読み込む" variant="secondary" onPress={onUseOther} />
        <Button title="この端末の内容で上書きする" variant="secondary" onPress={onOverwrite} />
      </View>
    </View>
  );
}

function ClearAll({ onClear }: { onClear: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    setAsking(false);
    setError(null);
  };
  const clear = async () => {
    setClearing(true);
    setError(null);
    try {
      await onClear();
      close();
    } catch (e) {
      setError(failureMessage('条件を消せませんでした', e));
    } finally {
      setClearing(false);
    }
  };

  return (
    <View style={styles.clear}>
      <Button title="入力した条件をすべて消す" variant="ghost" onPress={() => setAsking(true)} />
      <ConfirmDialog
        visible={asking}
        title="入力した条件をすべて消しますか？"
        message="「将来の見通し」のどの画面で入れた条件も消えます。ほかの端末からも消え、元に戻せません。家計簿の記録は消えません。"
        confirmLabel="すべて消す"
        loading={clearing}
        error={error}
        onConfirm={clear}
        onCancel={close}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  home: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    marginLeft: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pages: {
    padding: 4,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.inner,
    flexDirection: 'row',
    gap: spacing.xxs,
  },
  pagesWide: { width: 420, maxWidth: '100%' },
  page: {
    flex: 1,
    minWidth: 0,
    height: layout.touchTarget,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  conditions: { paddingTop: 14, paddingHorizontal: 16, paddingBottom: 6 },
  small: { fontSize: 13, lineHeight: 20 },
  clear: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 6 },
});
