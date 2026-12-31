import { View } from 'react-native';
import { AppText, BackButton, Screen } from '@/components/ui';

const SECTIONS = [
  {
    title: '1. 追加',
    body: '収入または支出を選び、カテゴリと金額を入力して保存します。固定費は期間を指定すると各月に一括登録できます。',
  },
  { title: '2. ダッシュボード', body: 'カレンダーと月次サマリーで、日ごとの収支を確認できます。' },
  { title: '3. 収支', body: '一覧の編集・削除、カテゴリ別集計、月次グラフを確認できます。' },
  { title: '4. カテゴリ', body: '子カテゴリの追加・並び替えができます。親カテゴリ（固定費など）は編集できません。' },
];

export default function HelpScreen() {
  return (
    <Screen title="使い方" left={<BackButton />}>
      <AppText variant="body" color="body">
        このアプリは家計の収入・支出を記録し、月ごとのバランスを把握するためのものです。
      </AppText>
      {SECTIONS.map((section) => (
        <View key={section.title} style={{ gap: 4, marginTop: 8 }}>
          <AppText variant="section" heading={2}>
            {section.title}
          </AppText>
          <AppText variant="body" color="body">
            {section.body}
          </AppText>
        </View>
      ))}
    </Screen>
  );
}
