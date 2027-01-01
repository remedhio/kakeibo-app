/**
 * 試算の条件の自動保存。画面や通信の方法には依存しない。
 *
 * - 入力が止まって少したってから保存する
 * - 読み込んだときから変わっていないときだけ保存する。ほかの端末が先に保存していたら、どちらを使うか選んでもらう
 * - 読み込めていない間は、何も保存しない
 */

/** データベースの1行 */
export type PlanRow = { data: unknown; revision: number; updatedAt: string };

export type PlanApi = {
  load: () => Promise<PlanRow | null>;
  /** 行を作る。もう行があれば null */
  create: (data: unknown) => Promise<PlanRow | null>;
  /** base から変わっていなければ保存する。変わっていたり、消えていたりしたら null */
  update: (data: unknown, base: PlanRow) => Promise<PlanRow | null>;
  remove: () => Promise<void>;
};

export type SaveStatus =
  | { kind: 'idle' }
  /** 入力が止まるのを待っているときも含む */
  | { kind: 'saving' }
  | { kind: 'saved' }
  | { kind: 'error'; error: unknown }
  /** ほかの端末で変更されている */
  | { kind: 'conflict' };

export type PlanState<T> = {
  load: { kind: 'loading' } | { kind: 'error'; error: unknown } | { kind: 'ready' };
  plan: T;
  save: SaveStatus;
};

type Options<T> = {
  api: PlanApi;
  empty: T;
  read: (data: unknown) => T;
  isSame: (a: T, b: T) => boolean;
  /** 入力が止まってから保存するまでの時間（ミリ秒） */
  delay?: number;
};

export class PlanSync<T> {
  private state: PlanState<T>;
  private readonly listeners = new Set<() => void>();
  /** 最後に読んだか保存した行と、その中身。行がなければ null と空の条件 */
  private base: PlanRow | null = null;
  private saved: T;
  /** 食い違ったときの、ほかの端末の行 */
  private other: { row: PlanRow | null; plan: T } | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running: Promise<void> | null = null;
  private loading: Promise<void> | null = null;
  private stopped = false;

  constructor(private readonly options: Options<T>) {
    this.saved = options.empty;
    this.state = { load: { kind: 'loading' }, plan: options.empty, save: { kind: 'idle' } };
  }

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** まだ保存が終わっていない入力があるか */
  hasUnsaved = () => this.running !== null || this.isDirty();

  /** 読み込む。2回目からは、保存していない入力がないときだけ、ほかの端末の変更を取り込む */
  load = (): Promise<void> => {
    this.loading ??= this.runLoad().finally(() => {
      this.loading = null;
    });
    return this.loading;
  };

  edit = (change: (plan: T) => T) => {
    if (this.stopped || this.state.load.kind !== 'ready') return;
    this.set({ plan: change(this.state.plan) });
    if (this.state.save.kind === 'conflict') return;
    this.clearTimer();
    if (this.isDirty()) {
      this.set({ save: { kind: 'saving' } });
      this.timer = setTimeout(this.flush, this.options.delay ?? 1000);
    } else if (!this.running) {
      this.set({ save: { kind: this.base ? 'saved' : 'idle' } });
    }
  };

  /** 待たずに、今すぐ保存する。「もう一度保存」と、画面を離れるときに使う */
  flush = (): Promise<void> => {
    this.clearTimer();
    if (this.stopped || this.state.load.kind !== 'ready' || this.state.save.kind === 'conflict') {
      return Promise.resolve();
    }
    this.running ??= this.runSave().finally(() => {
      this.running = null;
    });
    return this.running;
  };

  /** ほかの端末の内容を読み込む。この端末の入力は消える */
  useOther = () => {
    if (!this.other) return;
    this.accept(this.other.row, this.other.plan);
    this.set({ plan: this.saved, save: { kind: this.base ? 'saved' : 'idle' } });
  };

  /** この端末の内容で上書きする。その間にまた変わっていたら、もう一度選んでもらう */
  overwriteOther = (): Promise<void> => {
    if (!this.other) return Promise.resolve();
    this.accept(this.other.row, this.other.plan);
    this.set({ save: { kind: this.base ? 'saved' : 'idle' } });
    return this.flush();
  };

  /** 入力した条件を、行ごとすべて消す。失敗したら投げ、入力は残す */
  removeAll = async (): Promise<void> => {
    this.clearTimer();
    await this.running;
    // 消している間に、保存が始まらないようにする
    this.running = this.runRemove().finally(() => {
      this.running = null;
    });
    return this.running;
  };

  /** ログアウトしたときなど。保存をやめ、持っている内容を捨てる */
  stop = () => {
    this.stopped = true;
    this.clearTimer();
    this.listeners.clear();
    this.accept(null, this.options.empty);
    this.state = { load: { kind: 'loading' }, plan: this.options.empty, save: { kind: 'idle' } };
  };

  private isDirty = () => !this.options.isSame(this.state.plan, this.saved);

  private set(patch: Partial<PlanState<T>>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private accept(row: PlanRow | null, plan: T) {
    this.base = row;
    this.saved = plan;
    this.other = null;
  }

  private read(row: PlanRow | null): T {
    return row ? this.options.read(row.data) : this.options.empty;
  }

  private async runLoad() {
    const first = this.state.load.kind !== 'ready';
    if (!first && (this.hasUnsaved() || this.state.save.kind === 'conflict')) return;
    if (this.state.load.kind === 'error') this.set({ load: { kind: 'loading' } });
    const before = this.base;
    try {
      const row = await this.options.api.load();
      const plan = this.read(row);
      // 読んでいる間に入力や保存があれば、そちらを優先する。食い違いは保存のときに分かる
      if (this.stopped || (!first && (this.hasUnsaved() || this.base !== before))) return;
      if (!first && row?.revision === before?.revision && row?.updatedAt === before?.updatedAt) return;
      this.accept(row, plan);
      this.set({ load: { kind: 'ready' }, plan, save: { kind: 'idle' } });
    } catch (error) {
      // 読み直しの失敗では、今の内容を残す
      if (!this.stopped && first) this.set({ load: { kind: 'error', error } });
    }
  }

  private async runSave() {
    // 保存している間の入力も、続けて保存する
    while (!this.stopped && this.isDirty()) {
      this.clearTimer();
      this.set({ save: { kind: 'saving' } });
      const sent = this.state.plan;
      try {
        const row = await this.send(sent);
        if (this.stopped) return;
        if (!row) {
          this.clearTimer();
          this.set({ save: { kind: 'conflict' } });
          return;
        }
        this.accept(row, sent);
      } catch (error) {
        if (this.stopped) return;
        this.clearTimer();
        this.set({ save: { kind: 'error', error } });
        return;
      }
    }
    if (!this.stopped && this.state.save.kind !== 'idle') this.set({ save: { kind: this.base ? 'saved' : 'idle' } });
  }

  private async runRemove() {
    await this.options.api.remove();
    if (this.stopped) return;
    this.clearTimer();
    this.accept(null, this.options.empty);
    this.set({ plan: this.options.empty, save: { kind: 'idle' } });
  }

  /** @returns 保存した行。ほかの端末が先に変えていたら null */
  private async send(plan: T): Promise<PlanRow | null> {
    const { api, isSame } = this.options;
    const row = await (this.base ? api.update(plan, this.base) : api.create(plan));
    if (row) return row;

    const current = await api.load();
    const currentPlan = this.read(current);
    // 前の保存が届いていて、返事だけが失われていた
    if (current && isSame(currentPlan, plan)) return current;
    this.other = { row: current, plan: currentPlan };
    return null;
  }
}
