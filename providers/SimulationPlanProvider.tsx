import { ReactNode, createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { simulationPlanApi } from '@/lib/api/simulationPlan';
import { EMPTY_PLAN, isSameData, readPlanData, type PlanData } from '@/lib/simulation/planData';
import { PlanSync } from '@/lib/simulation/planSync';
import { useAuth } from '@/providers/AuthProvider';

const PlanContext = createContext<PlanSync<PlanData> | null>(null);

/**
 * 試算の条件を、「将来の見通し」の3つの画面で共有する。
 * 条件には年収や資産が入るので、端末には保存しない。ログアウトすると、ここで捨てる
 */
export function SimulationPlanProvider({ children }: { children: ReactNode }) {
  const userId = useAuth().session?.user?.id;
  const [sync, setSync] = useState<PlanSync<PlanData> | null>(null);

  useEffect(() => {
    if (!userId) return;
    const created = new PlanSync<PlanData>({
      api: simulationPlanApi(userId),
      empty: EMPTY_PLAN,
      read: readPlanData,
      isSame: isSameData,
    });
    setSync(created);
    return () => {
      created.stop();
      setSync(null);
    };
  }, [userId]);

  return <PlanContext.Provider value={sync}>{children}</PlanContext.Provider>;
}

const LOADING = { load: { kind: 'loading' }, plan: EMPTY_PLAN, save: { kind: 'idle' } } as const;
const noSubscription = () => () => {};

/**
 * 試算の条件と、その保存の状態
 * @param focused 画面が前に出ているか。離れるときに保存し、戻ったときに読み直す
 */
export function useSimulationPlan(focused: boolean) {
  const sync = useContext(PlanContext);
  const state = useSyncExternalStore(sync?.subscribe ?? noSubscription, sync?.getState ?? (() => LOADING));

  useEffect(() => {
    if (!sync || !focused) return;
    sync.load();

    const appState = AppState.addEventListener('change', (status) => {
      if (status === 'active') sync.load();
      else sync.flush();
    });
    if (Platform.OS !== 'web') {
      return () => {
        appState.remove();
        sync.flush();
      };
    }

    // 並べて開いたウィンドウに戻ったとき。タブは見えたままなので、AppState は変わらない
    const onFocus = () => sync.load();
    // 保存の途中でタブを閉じると内容が失われるので、ブラウザに確かめてもらう
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!sync.hasUnsaved()) return;
      sync.flush();
      event.preventDefault();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      appState.remove();
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('beforeunload', onBeforeUnload);
      sync.flush();
    };
  }, [sync, focused]);

  return { ...state, sync };
}
