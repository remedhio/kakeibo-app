import { View } from 'react-native';
import { AppText, BackButton, Screen } from '@/components/ui';

const SECTIONS = [
  {
    title: '追加',
    body: '金額、日付、カテゴリを入れて保存します。同じカテゴリの記録が増えると、上に「よく使う」が並び、押すとカテゴリとメモが入ります。続けて入力できるように、保存したあとも日付は残ります。間違えたときは、次の保存をするか画面を離れるまで「取り消す」を押せます。',
  },
  {
    title: '毎月の固定費',
    body: '固定費のカテゴリを選ぶと「毎月くり返す」を選べます。期間を決めると、各月1日の記録をまとめて登録します。登録が今月か先月で終わるときは、ホームでお知らせします。「続ける」を押すと、金額と期間を決めて続きを登録できます。',
  },
  {
    title: 'ホーム',
    body: '今月あと使えるお金、収入、支出、投資と、日ごとの金額を確認できます。投資は支出に含みません。カレンダーの日付を押すとその日の記録が出て、記録を押すと直せます。',
  },
  {
    title: '月の予算',
    body: 'ホームから、変動費と特別費の予算を決められます。変えた予算は今月から使い、来月以降も続きます。過去の月の予算は変わりません。',
  },
  {
    title: '先月と比べる',
    body: 'ホームで、変動費を先月の同じ日までと比べられます。差の大きいカテゴリから並び、押すと12か月の推移を見られます。',
  },
  {
    title: '収支',
    body: '記録を日付順かカテゴリ別合計で見られます。記録を押すと、直すか削除できます。くり返しの記録は、その月だけか、その月以降すべてかを選べます。カテゴリを押すと、12か月の推移を見られます。',
  },
  {
    title: '記録を探す',
    body: '収支の虫めがねから、メモ、カテゴリの名前、ちょうどの金額で、全部の月の記録を探せます。空白で区切ると、全部の言葉に合う記録だけが出ます。',
  },
  {
    title: 'カテゴリ',
    body: 'カテゴリの追加、名前の変更、並べ替え、削除ができます。削除しても記録は消えず、「未分類」に移ります。固定費や変動費などの大きな分類は変えられません。',
  },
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
