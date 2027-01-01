import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText, Icon, Tap } from '@/components/ui';
import { colors, layout, radius, spacing } from '@/constants/theme';
import { formatCount, formatMan } from '@/lib/simulation/display';
import {
  AGE_RANGE,
  CUSTOM_EVENT,
  EVENT_PRESETS,
  MAX_CHILDREN,
  MAX_EVENT_NAME,
  UNNAMED_EVENT,
  canAddEvent,
  childAges,
  lastAge,
  loanTypeOf,
  moveEvent,
  newEvent,
  partnerLoanOf,
  setKind,
  setLastAge,
  setTiming,
  timingOf,
  type EventTiming,
  type LifeConditions,
  type SavedEvent,
} from '@/lib/simulation/lifeData';
import type { LoanType } from '@/lib/simulation/lifePlan';
import { createUuid } from '@/lib/uuid';
import { NumberRow, PickRow, StepperRow, TextRow } from './controls';
import { LOAN_TYPE_LABELS } from './LifeLoan';
import type { SimulationProps } from './SimulationScreen';

type Props = Pick<SimulationProps, 'plan' | 'edit' | 'averages'> & {
  /** 出す種類。なければ全部 */
  show?: GroupId[];
  /** 65歳からなどの、計算した年金の年額（万円）。まだ計算できなければ undefined */
  pension?: number;
};

export type GroupId =
  | 'family'
  | 'birth'
  | 'work'
  | 'deduction'
  | 'living'
  | 'home'
  | 'education'
  | 'assets'
  | 'pension'
  | 'insurance'
  | 'events'
  | 'economy';

type Group = { id: GroupId; title: string; summary: string; hidden?: boolean; rows: () => ReactNode };
type Key<V> = { [K in keyof LifeConditions]: LifeConditions[K] extends V ? K : never }[keyof LifeConditions];

const ASSUMED = '仮の数字';
const man = (value: number | null, prefix = '') => (value === null ? '未入力' : `${prefix}${formatAmount(value)}万円`);
const formatAmount = (value: number) => value.toLocaleString('ja-JP', { maximumFractionDigits: 2 });

/** ライフプランの条件。種類ごとに折りたたみ、1つずつ開く */
export function LifeForm({ plan, edit, averages, show, pension }: Props) {
  const { life, shared } = plan;
  // 最初は、計算に足りない項目のあるところを開いておく
  const [open, setOpen] = useState<GroupId | null>(
    life.age === null ? 'family' : life.salary === null ? 'work' : null,
  );
  /** 中身を開いているライフイベント */
  const [openEvent, setOpenEvent] = useState<string | null>(null);
  const put = (patch: Partial<LifeConditions>) => edit('life', patch);
  const addEvent = (preset: typeof CUSTOM_EVENT) => {
    const event = newEvent(preset, createUuid(), life);
    put({ events: [...life.events, event] });
    setOpenEvent(event.id);
  };

  const amount = (key: Key<number | null>, label: string, unit = '万円', note?: string) => (
    <NumberRow
      key={key}
      label={label}
      note={note}
      unit={unit}
      digits={5}
      decimals={2}
      value={life[key]}
      // 空欄のままにできない項目は、消したら0にする
      onChange={(value) => put({ [key]: value ?? (NULLABLE.has(key) ? null : 0) })}
    />
  );
  /** ほかの画面と共通の金額。保存は円、入力は万円 */
  const sharedAmount = (
    key: 'deposit' | 'cash' | 'investment' | 'monthlyInvestment',
    label: string,
    note?: string,
    fallback: number | null = null,
  ) => {
    const yen = shared[key] ?? fallback;
    return (
      <NumberRow
        label={label}
        note={note}
        unit="万円"
        digits={6}
        decimals={4}
        value={yen === null ? null : yen / 10000}
        onChange={(value) => edit('shared', { [key]: value === null ? null : Math.round(value * 10000) })}
      />
    );
  };
  const step = (
    key: Key<number>,
    label: string,
    unit: string,
    [min, max, size = 1]: [min: number, max: number, size?: number],
    note?: string,
  ) => (
    <StepperRow
      key={key}
      label={label}
      note={note}
      unit={unit}
      min={min}
      max={max}
      step={size}
      verbs={['減らす', '増やす']}
      value={Math.min(max, Math.max(min, life[key]))}
      onChange={(value) => put({ [key]: value })}
    />
  );
  const pick = <K extends Key<string>>(
    key: K,
    label: string,
    options: { value: LifeConditions[K] & string; label: string }[],
    note?: string,
  ) => (
    <PickRow
      label={label}
      note={note}
      options={options}
      value={life[key] as LifeConditions[K] & string}
      onChange={(value) => put({ [key]: value })}
    />
  );

  const coupled = life.partner !== 'none';
  const age = life.age ?? AGE_RANGE.min;
  const loanType = loanTypeOf(life);
  const ages = childAges(life);
  const childStep = (key: 'child1' | 'child2' | 'child3', i: number) =>
    step(
      key,
      `子ども${i + 1}`,
      '歳',
      [-10, 25],
      life[key] < 0
        ? `${-life[key]}年後に生まれる予定`
        : life[key] === 0
          ? '今年生まれる'
          : 'マイナスにすると、これから生まれる予定',
    );
  const premiums =
    life.lifePremium === null && life.medicalPremium === null
      ? '未入力'
      : `月${formatAmount((life.lifePremium ?? 0) + (life.medicalPremium ?? 0))}万円`;
  const leaveNote = (who: 'self' | 'partner') =>
    life.birthParent === who ? '産休が終わってから' : '子どもが生まれてから';

  /** 配偶者がいるときだけ、借り方を選ぶ */
  const loanTypePick = () =>
    coupled ? (
      <PickRow
        twoColumns
        label="ローンの借り方"
        note={LOAN_TYPE_NOTES[loanType]}
        options={LOAN_TYPE_OPTIONS}
        value={loanType}
        onChange={(value) => put({ loanType: value })}
      />
    ) : null;
  const insurancePick = () => {
    const options = {
      single: [{ value: 'own', label: 'なくなる' }],
      jointGuarantee: [{ value: 'own', label: 'なくなる' }],
      pair: [
        { value: 'own', label: 'その人の分' },
        { value: 'together', label: '2人の分' },
      ],
      jointDebt: [
        { value: 'own', label: '自分だけ' },
        { value: 'together', label: '2人とも' },
      ],
    }[loanType];
    const two = options.length > 1;
    return (
      <PickRow
        label={
          {
            single: '自分が亡くなったらローンは',
            jointGuarantee: '自分が亡くなったらローンは',
            pair: '亡くなったときになくなるローン',
            jointDebt: '団体信用生命保険に入る人',
          }[loanType]
        }
        note={
          two
            ? '団体信用生命保険の入り方で変わります。2人の分を保障する保険では、金利が上がることがあります'
            : '団体信用生命保険に入っていれば、なくなります'
        }
        options={[...options, { value: 'none', label: two ? 'なし' : '残る' }]}
        value={!life.loanInsured ? 'none' : two && life.loanInsuredTogether ? 'together' : 'own'}
        onChange={(value) =>
          put({ loanInsured: value !== 'none', ...(two && value !== 'none' ? { loanInsuredTogether: value === 'together' } : {}) })
        }
      />
    );
  };

  const groups: Group[] = [
    {
      id: 'family',
      title: '家族',
      summary: [
        life.age === null ? '自分の年齢 未入力' : `${life.age}歳`,
        life.partner === 'married'
          ? `配偶者${life.partnerAge === null ? '（年齢 未入力）' : `${life.partnerAge}歳`}`
          : coupled
            ? `${Math.max(age, life.marriageAge)}歳で結婚`
            : '配偶者なし',
        `子ども${life.children}人`,
      ].join('、'),
      rows: () => (
        <>
          <NumberRow
            label="自分の年齢"
            unit="歳"
            digits={3}
            range={AGE_RANGE}
            value={life.age}
            onChange={(value) => put({ age: value })}
          />
          {pick('partner', '配偶者', [
            { value: 'none', label: 'いない' },
            { value: 'married', label: 'いる' },
            { value: 'planned', label: '結婚予定' },
          ])}
          {coupled ? (
            <NumberRow
              label="配偶者の今の年齢"
              unit="歳"
              digits={3}
              range={AGE_RANGE}
              value={life.partnerAge}
              onChange={(value) => put({ partnerAge: value })}
            />
          ) : null}
          {life.partner === 'planned' ? (
            <>
              {step('marriageAge', '結婚する年齢', '歳', [age, 80])}
              {amount('marriageCost', '結婚の費用', '万円', `式、旅行、新居など。${ASSUMED}`)}
              {amount('marriageLivingCost', '結婚で増える生活費', '万円/月', ASSUMED)}
            </>
          ) : null}
          {step('children', '子どもの人数', '人', [0, MAX_CHILDREN])}
          {(['child1', 'child2', 'child3'] as const).slice(0, life.children).map(childStep)}
          {step('endAge', '何歳まで見るか', '歳', [80, 105, 5])}
        </>
      ),
    },
    {
      id: 'birth',
      title: '産休と育休',
      hidden: !ages.some((a) => a <= 0),
      summary: `育休 自分${life.selfLeaveMonths}か月${coupled ? `、配偶者${life.partnerLeaveMonths}か月` : ''}`,
      rows: () => (
        <>
          {pick(
            'birthParent',
            '出産する人',
            [
              { value: 'self', label: '自分' },
              { value: 'partner', label: '配偶者' },
            ],
            '産休は産前42日と産後56日で計算',
          )}
          {step('selfLeaveMonths', '自分の育休', 'か月', [0, 24], leaveNote('self'))}
          {coupled ? step('partnerLeaveMonths', '配偶者の育休', 'か月', [0, 24], leaveNote('partner')) : null}
          {pick('shortTimeBy', '復帰後の時短勤務', [
            { value: 'none', label: 'しない' },
            { value: 'self', label: '自分' },
            { value: 'partner', label: '配偶者' },
          ])}
          {life.shortTimeBy !== 'none' ? (
            <>
              {step('shortTimeUntilAge', '子どもが何歳まで', '歳', [1, 9])}
              {step('shortTimePayPercent', '時短のときの給料', '%', [50, 100, 5])}
            </>
          ) : null}
          {amount('birthCost', '出産の費用', '万円', `別に一時金50万円を受け取る計算。${ASSUMED}`)}
        </>
      ),
    },
    {
      id: 'work',
      title: '収入',
      summary: `年収${life.salary === null ? ' 未入力' : man(life.salary)}、${life.retireAge}歳まで働く`,
      rows: () => (
        <>
          {amount('salary', '年収', '万円', '税金を引く前。賞与も含む')}
          {amount('bonus', 'そのうち賞与', '万円', '育休の給付は賞与を除いて計算')}
          {step('raisePercent', '昇給', '%', [0, 5, 0.5], `60歳まで、1年ごと。${ASSUMED}`)}
          {step('retireAge', '何歳まで働くか', '歳', [50, 75])}
          {step('payFrom60Percent', '60歳からの給料', '%', [0, 100, 5], `それまでの給料に対して。${ASSUMED}`)}
          {amount('retirementBenefit', '退職金', '万円', 'なければ0')}
          {coupled ? (
            <>
              {amount('partnerSalary', '配偶者の年収', '万円', '130万円未満は扶養の中として計算')}
              {step('partnerRetireAge', '配偶者は何歳まで', '歳', [50, 75])}
            </>
          ) : null}
        </>
      ),
    },
    {
      id: 'deduction',
      title: '税金を減らす控除',
      summary:
        life.ideco || life.otherDeduction
          ? `iDeCo 月${formatAmount(life.ideco)}万円、その他${formatAmount(life.otherDeduction)}万円`
          : '使っていない',
      rows: () => (
        <>
          {amount('ideco', 'iDeCoの掛金', '万円/月', '会社員の上限は月6.2万円（企業年金を含む）')}
          {amount('idecoBalance', '今のiDeCo残高')}
          {amount('otherDeduction', 'そのほかの控除', '万円/年', '医療費、地震保険料など')}
        </>
      ),
    },
    {
      id: 'living',
      title: '生活費',
      summary: man(life.livingCost, '月'),
      rows: () => (
        <>
          {amount('livingCost', '今の生活費', '万円/月', '住まい、教育、保険を除く')}
          {averages.months ? (
            <AppText variant="caption" color="body" style={styles.reference}>
              参考: 家計簿の支出は、{averages.months}か月の平均で月{formatAmount(Math.round(averages.spending / 1000) / 10)}
              万円です（投資を除く）。住まい、教育、保険の支出も入っているので、その分を引いて入れてください。
            </AppText>
          ) : null}
          {step('livingAfterRetirePercent', '仕事をやめた後', '%', [50, 120, 5], `今の生活費に対して。${ASSUMED}`)}
          {life.children
            ? amount('childLivingCost', '子ども1人の生活費', '万円/月', `生まれたら増え、独立したら減る分。${ASSUMED}`)
            : null}
          {amount('yearlyExtra', '旅行などの特別な支出', '万円/年', '生活費に入っていない分だけ')}
        </>
      ),
    },
    {
      id: 'home',
      title: '住まい',
      summary: {
        rent: `賃貸 ${man(life.rent, '月')}`,
        own: `持ち家 ローン ${man(life.loanPayment, '月')}`,
        planToBuy: `${Math.max(age, life.buyAge)}歳で${man(life.housePrice)}の家を買う、${LOAN_TYPE_LABELS[loanType]}`,
      }[life.home],
      rows: () => (
        <>
          {pick('home', '住まい方', [
            { value: 'rent', label: '賃貸' },
            { value: 'own', label: '持ち家' },
            { value: 'planToBuy', label: '購入予定' },
          ])}
          {life.home === 'own' ? (
            <>
              {loanTypePick()}
              {amount('loanPayment', loanType === 'pair' ? '自分のローンの返済' : 'ローンの返済', '万円/月', 'なければ0')}
              {step('loanYearsLeft', loanType === 'pair' ? '自分の返済の残り' : '返済の残り', '年', [0, 40])}
              {loanType === 'pair' ? (
                <>
                  {amount('partnerLoanPayment', '配偶者のローンの返済', '万円/月', 'なければ0')}
                  {step('partnerLoanYearsLeft', '配偶者の返済の残り', '年', [0, 40])}
                </>
              ) : null}
            </>
          ) : (
            amount('rent', '家賃', '万円/月', life.home === 'planToBuy' ? '家を買うまで' : 'ずっと続く計算')
          )}
          {life.home === 'planToBuy' ? (
            <>
              {step('buyAge', '買う年齢', '歳', [age, 80])}
              {amount('housePrice', '家の値段', '万円', `別に諸費用7%を足します。${ASSUMED}`)}
              {amount('downPayment', '頭金', '万円', ASSUMED)}
              {loanTypePick()}
              {loanType === 'pair' ? (
                <NumberRow
                  label="配偶者が借りる額"
                  note={`残りの${formatAmount(Math.max(0, life.housePrice - life.downPayment) - partnerLoanOf(life))}万円は自分`}
                  unit="万円"
                  digits={5}
                  decimals={2}
                  value={partnerLoanOf(life)}
                  onChange={(value) => put({ partnerLoanAmount: value })}
                />
              ) : null}
              {loanType === 'jointDebt'
                ? step(
                    'loanSelfSharePercent',
                    '自分が負担する割合',
                    '%',
                    [0, 100, 5],
                    `配偶者は${100 - life.loanSelfSharePercent}%。控除もこの割合で分けます`,
                  )
                : null}
              {step('loanYears', loanType === 'pair' ? '自分の返済期間' : '返済期間', '年', [10, 40])}
              {step(
                'loanRatePercent',
                loanType === 'pair' ? '自分のローンの金利' : 'ローンの金利',
                '%',
                [0, 6, 0.1],
                `ずっと同じとして計算。${ASSUMED}`,
              )}
              {loanType === 'pair' ? (
                <>
                  <StepperRow
                    label="配偶者の返済期間"
                    unit="年"
                    min={10}
                    max={40}
                    step={1}
                    verbs={VERBS}
                    value={life.partnerLoanYears ?? life.loanYears}
                    onChange={(partnerLoanYears) => put({ partnerLoanYears })}
                  />
                  <StepperRow
                    label="配偶者のローンの金利"
                    unit="%"
                    min={0}
                    max={6}
                    step={0.1}
                    verbs={VERBS}
                    value={life.partnerLoanRatePercent ?? life.loanRatePercent}
                    onChange={(partnerLoanRatePercent) => put({ partnerLoanRatePercent })}
                  />
                </>
              ) : null}
              {amount(
                'housingCreditCap',
                '住宅ローン控除の上限',
                '万円/年',
                loanType === 'pair' || loanType === 'jointDebt'
                  ? '1人あたり。家の種類で変わります。13年間'
                  : '家の種類で変わります。13年間',
              )}
            </>
          ) : null}
          {life.home !== 'rent' ? insurancePick() : null}
          {life.home !== 'rent'
            ? amount('homeUpkeep', '税金と修理など', '万円/月', `固定資産税、管理費、修繕。${ASSUMED}`)
            : null}
        </>
      ),
    },
    {
      id: 'education',
      title: '子どもの教育',
      hidden: !life.children,
      summary: `${{ public: '高校まで公立', privateFromHigh: '高校から私立', privateFromJunior: '中学から私立' }[life.schooling]}、${
        { national: '国公立大学', private: '私立大学', none: '大学に行かない' }[life.university]
      }`,
      rows: () => (
        <>
          {pick('schooling', '高校まで', [
            { value: 'public', label: '公立' },
            { value: 'privateFromHigh', label: '高校から私立' },
            { value: 'privateFromJunior', label: '中学から私立' },
          ])}
          {pick('university', '大学', [
            { value: 'national', label: '国公立' },
            { value: 'private', label: '私立' },
            { value: 'none', label: '行かない' },
          ])}
          {amount('studentAllowance', '大学生への仕送り', '万円/月')}
        </>
      ),
    },
    {
      id: 'assets',
      title: '今の資産と積み立て',
      summary: (
        [
          ['預金', shared.deposit],
          ['現金', shared.cash],
          ['投資', shared.investment],
        ] as const
      )
        .map(([name, yen]) => (yen === null ? `${name} 未入力` : `${name}${formatMan(yen)}万円`))
        .join('、'),
      rows: () => (
        <>
          <AppText variant="caption" color="body" style={styles.reference}>
            預金、現金、投資額、積み立て、利回りは、「家計全体」「資産運用」と共通です。
          </AppText>
          {sharedAmount('deposit', '今の預金', '銀行の口座')}
          {sharedAmount('cash', '今の現金', '手元のお金。利息はなく、最後に使う計算')}
          {sharedAmount('investment', '今の投資額')}
          {sharedAmount(
            'monthlyInvestment',
            '毎月の積み立て',
            shared.monthlyInvestment === null
              ? '仕事をやめるまで。「投資」の記録から'
              : '仕事をやめるまで。空にすると記録の平均',
            averages.investment,
          )}
          {pick(
            'account',
            '投資の口座',
            [
              { value: 'nisa', label: 'NISA' },
              { value: 'taxable', label: '課税口座' },
            ],
            life.account === 'nisa'
              ? '年360万円、合計1,800万円まで。超えた分は課税口座'
              : '利益に20.315%の税金',
          )}
          <StepperRow
            label="投資の利回り"
            note={`年率。手数料を引いた後。${ASSUMED}`}
            unit="%"
            min={0}
            max={10}
            step={0.5}
            value={shared.returnPercent}
            onChange={(returnPercent) => edit('shared', { returnPercent })}
          />
          {step('depositRatePercent', '預金の金利', '%', [0, 3, 0.1], `年率。${ASSUMED}`)}
        </>
      ),
    },
    {
      id: 'pension',
      title: '年金',
      summary: `${life.pensionStartAge}歳から${pension === undefined ? '' : `年${formatCount(pension)}万円`}`,
      rows: () => (
        <>
          {pick('pensionFrom', '金額の決め方', [
            { value: 'salary', label: '年収から計算' },
            { value: 'manual', label: '自分で入力' },
          ])}
          {life.pensionFrom === 'manual'
            ? amount('pensionAmount', '65歳からの年金', '万円/年', 'ねんきん定期便の見込額')
            : null}
          {step('pensionStartAge', '受け取り始める年齢', '歳', [60, 75], '早いと減り、遅いと増えます')}
          {step('pensionLevelPercent', '将来の年金の水準', '%', [60, 100, 5], `今の制度に対して。${ASSUMED}`)}
        </>
      ),
    },
    {
      id: 'insurance',
      title: '保険',
      summary: `保険料 ${premiums}、死亡保険 ${man(life.selfDeathBenefit)}`,
      rows: () => (
        <>
          {amount('lifePremium', '生命保険の保険料', '万円/月', '生活費に入っていない分だけ')}
          {amount('medicalPremium', '医療保険などの保険料', '万円/月', 'がん保険、介護保険も')}
          {step('insuredUntilAge', '何歳まで入るか', '歳', [age, life.endAge])}
          {amount('selfDeathBenefit', '自分の死亡保険金', '万円', 'なければ0')}
          {coupled ? amount('partnerDeathBenefit', '配偶者の死亡保険金', '万円', 'なければ0') : null}
          {amount('disabilityBenefit', '働けないときの保険金', '万円/月', '就業不能保険など。なければ0')}
        </>
      ),
    },
    {
      id: 'events',
      title: 'ライフイベント',
      summary: life.events.map((e) => `${e.age}歳 ${e.label || UNNAMED_EVENT}`).join('、') || 'まだありません',
      rows: () => (
        <>
          {life.events.map((event) => (
            <EventRows
              key={event.id}
              event={event}
              life={life}
              open={openEvent === event.id}
              onToggle={() => setOpenEvent(openEvent === event.id ? null : event.id)}
              onChange={(patch) =>
                put({ events: life.events.map((e) => (e.id === event.id ? { ...e, ...patch } : e)) })
              }
              onRemove={() => put({ events: life.events.filter((e) => e.id !== event.id) })}
            />
          ))}
          <View role="group" aria-label="ライフイベントを足す" style={styles.add}>
            <AppText variant="body">ライフイベントを足す</AppText>
            {canAddEvent(life.events) ? (
              <View style={styles.chips}>
                <Tap
                  label="ライフイベントを自分で作る"
                  onPress={() => addEvent(CUSTOM_EVENT)}
                  style={[styles.chip, { backgroundColor: colors.selected }]}>
                  <AppText variant="label">＋ 自分で作る</AppText>
                </Tap>
                {EVENT_PRESETS.map((preset) => (
                  <Tap
                    key={preset.label}
                    label={`${preset.label}を足す`}
                    onPress={() => addEvent(preset)}
                    style={styles.chip}>
                    <AppText variant="label">＋ {preset.label}</AppText>
                  </Tap>
                ))}
              </View>
            ) : (
              <AppText variant="caption" color="body">
                これ以上は足せません。使わないものを消してください。
              </AppText>
            )}
          </View>
          {amount('careCost', '介護や葬儀', '万円', `85歳の年にまとめて。${ASSUMED}`)}
        </>
      ),
    },
    {
      id: 'economy',
      title: '物価',
      summary: `年${life.inflationPercent}%ずつ上がる`,
      rows: () => step('inflationPercent', '物価の上昇', '%', [0, 5, 0.5], `年率。${ASSUMED}`),
    },
  ];

  return groups
    .filter((group) => !group.hidden && (!show || show.includes(group.id)))
    .map(({ id, title, summary, rows }) => (
      <View key={id} style={styles.group}>
        <Tap label={`${title} ${summary}`} expanded={open === id} onPress={() => setOpen(open === id ? null : id)} style={styles.toggle}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <AppText variant="body" style={{ fontWeight: '500' }}>
              {title}
            </AppText>
            <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
              {summary}
            </AppText>
          </View>
          <Icon name={open === id ? 'chevronUp' : 'chevronDown'} size={18} color={colors.muted} />
        </Tap>
        {open === id ? (
          <View style={styles.panel}>
            <View style={{ marginTop: -1 }}>{rows()}</View>
          </View>
        ) : null}
      </View>
    ));
}

/** 空欄のままにできる項目 */
const NULLABLE = new Set<keyof LifeConditions>([
  'salary',
  'bonus',
  'retirementBenefit',
  'partnerSalary',
  'livingCost',
  'rent',
  'loanPayment',
  'partnerLoanPayment',
  'pensionAmount',
  'lifePremium',
  'medicalPremium',
  'selfDeathBenefit',
  'partnerDeathBenefit',
]);

const VERBS: [string, string] = ['減らす', '増やす'];

const LOAN_TYPE_OPTIONS = (Object.keys(LOAN_TYPE_LABELS) as LoanType[]).map((value) => ({
  value,
  label: LOAN_TYPE_LABELS[value],
}));
const LOAN_TYPE_NOTES: Record<LoanType, string> = {
  single: '自分だけで1本を借ります。控除も保険も自分だけです',
  pair: '自分と配偶者が1本ずつ借り、お互いの保証人になります。控除はそれぞれ受けられます',
  jointDebt: '1本のローンを2人で返します。控除はそれぞれ受けられます。扱う銀行は限られます',
  jointGuarantee: '2人の年収で審査を受け、借りるのは自分だけです。控除も保険も自分だけです',
};

type EventRowsProps = {
  event: SavedEvent;
  life: LifeConditions;
  open: boolean;
  onToggle: () => void;
  onChange: (patch: Partial<SavedEvent>) => void;
  onRemove: () => void;
};

const KINDS: { value: SavedEvent['kind']; label: string }[] = [
  { value: 'expense', label: '出費' },
  { value: 'income', label: '収入' },
  { value: 'job', label: '年収' },
  { value: 'break', label: '休み' },
];
const KIND_NOTES: Record<SavedEvent['kind'], string> = {
  expense: 'お金が出ていくこと',
  income: 'お金が入ってくること。税金を引いた後の額で入れます',
  job: '転職や働き方を変えて、年収が変わること',
  break: '仕事を休み、その間の給料が0円になること',
};
const TIMINGS: { value: EventTiming; label: string }[] = [
  { value: 'once', label: '1回だけ' },
  { value: 'span', label: '毎年続く' },
  { value: 'repeat', label: '何年かごと' },
];
const JOB_TIMINGS: typeof TIMINGS = [
  { value: 'once', label: 'その後ずっと' },
  { value: 'span', label: '期間だけ' },
];

/** 「40歳から45歳まで、月2万円」のように、1行にまとめる */
function describeEvent(event: SavedEvent): string {
  const timing = timingOf(event);
  const ages = {
    once: event.kind === 'job' ? `${event.age}歳から` : `${event.age}歳`,
    span: `${event.age}歳から${lastAge(event)}歳まで`,
    repeat: `${event.age}歳から${event.repeatYears}年ごと、${lastAge(event)}歳まで`,
  }[timing];
  const unit = timing !== 'span' ? '' : event.monthly ? '月' : '年';
  const amount = {
    expense: `${unit}${formatAmount(event.amount)}万円の出費`,
    income: `${unit}${formatAmount(event.amount)}万円の収入`,
    job: `年収${formatAmount(event.amount)}万円`,
    break: '仕事を休む',
  }[event.kind];
  return `${ages}、${amount}`;
}

function EventRows({ event, life, open, onToggle, onChange, onRemove }: EventRowsProps) {
  const name = event.label || UNNAMED_EVENT;
  const summary = describeEvent(event);
  const timing = timingOf(event);
  const works = event.kind === 'job' || event.kind === 'break';
  const ageRow = (label: string, value: number, min: number, change: (age: number) => void) => (
    <NumberRow
      key={label}
      label={label}
      unit="歳"
      digits={3}
      range={{ min: Math.min(min, value), max: Math.max(life.endAge, value) }}
      value={value}
      onChange={(next) => next !== null && change(next)}
    />
  );

  return (
    <View>
      <Tap label={`${name} ${summary}`} expanded={open} onPress={onToggle} style={styles.event}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="item">{name}</AppText>
          <AppText color="body" style={{ fontSize: 13, lineHeight: 20 }}>
            {summary}
          </AppText>
        </View>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} size={18} color={colors.muted} />
      </Tap>
      {open ? (
        <>
          <TextRow
            label="名前"
            placeholder="例: 留学、習い事、親への仕送り"
            maxLength={MAX_EVENT_NAME}
            value={event.label}
            onChange={(label) => onChange({ label })}
          />
          <PickRow
            label="種類"
            note={KIND_NOTES[event.kind]}
            options={KINDS}
            value={event.kind}
            onChange={(kind) => onChange(setKind(event, kind, life))}
          />
          {works && life.partner !== 'none' ? (
            <PickRow
              label="だれの仕事か"
              options={[
                { value: 'self', label: '自分' },
                { value: 'partner', label: '配偶者' },
              ]}
              value={event.who}
              onChange={(who) => onChange({ who })}
            />
          ) : null}
          {event.kind !== 'break' ? (
            <PickRow
              label={works ? 'いつまで続くか' : '起き方'}
              note={works && timing === 'span' ? '期間が終わると、前の年収に戻ります' : undefined}
              options={works ? JOB_TIMINGS : TIMINGS}
              value={timing}
              onChange={(next) => onChange(setTiming(event, next, life.endAge))}
            />
          ) : null}
          {ageRow(timing === 'once' && !works ? '何歳のとき' : '何歳から', event.age, life.age ?? AGE_RANGE.min, (age) =>
            onChange(moveEvent(event, age, life.endAge)),
          )}
          {timing !== 'once'
            ? ageRow('何歳まで', lastAge(event), event.age, (last) => onChange(setLastAge(event, last)))
            : null}
          {timing === 'repeat' ? (
            <StepperRow
              label="間隔"
              unit="年"
              min={2}
              max={30}
              step={1}
              verbs={VERBS}
              value={event.repeatYears ?? 2}
              onChange={(repeatYears) => onChange({ repeatYears })}
            />
          ) : null}
          {timing === 'span' && !works ? (
            <PickRow
              label="金額の入れ方"
              options={[
                { value: 'year', label: '1年の額' },
                { value: 'month', label: '1か月の額' },
              ]}
              value={event.monthly ? 'month' : 'year'}
              onChange={(value) => onChange({ monthly: value === 'month' })}
            />
          ) : null}
          {event.kind !== 'break' ? (
            <NumberRow
              label={event.kind === 'job' ? '新しい年収' : timing === 'repeat' ? '1回の金額' : '金額'}
              note="今の物価での額"
              unit={timing !== 'span' || works ? '万円' : event.monthly ? '万円/月' : '万円/年'}
              digits={5}
              decimals={2}
              value={event.amount}
              onChange={(value) => onChange({ amount: value ?? 0 })}
            />
          ) : null}
          <Tap label={`${name}を消す`} onPress={onRemove} style={styles.remove}>
            <AppText variant="label" color="danger">
              このイベントを消す
            </AppText>
          </Tap>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { borderTopWidth: 1, borderTopColor: colors.line },
  toggle: { minHeight: 60, paddingVertical: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: 10 },
  panel: {
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.group,
    backgroundColor: colors.group,
    overflow: 'hidden',
  },
  reference: { paddingVertical: spacing.xs },
  add: { paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.line, gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  event: {
    minHeight: 60,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  remove: {
    minHeight: layout.touchTarget,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
