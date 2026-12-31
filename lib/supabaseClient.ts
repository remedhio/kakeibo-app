import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase URL/Anon Key が設定されていません (.env を確認)');
}

export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '', {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    // どの画面のURLからも認証情報を読むと、細工したリンクで保存済みのログインが消える。
    // 再設定メールのコードだけを AuthProvider で受け取る
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});
