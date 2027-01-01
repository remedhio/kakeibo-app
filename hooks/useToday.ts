import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { toISODate } from '@/lib/format';

const now = () => toISODate(new Date());

/** 今日の日付（YYYY-MM-DD）。開いたまま日付が変わったとき、ほかのアプリやタブから戻ったときにも合わせる */
export function useToday(): string {
  const [today, setToday] = useState(now);

  useEffect(() => {
    const update = () => setToday(now());
    const subscription = AppState.addEventListener('change', update);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    const date = new Date();
    const tomorrow = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const timer = setTimeout(() => setToday(now()), tomorrow.getTime() - date.getTime());
    return () => clearTimeout(timer);
  }, [today]);

  return today;
}
