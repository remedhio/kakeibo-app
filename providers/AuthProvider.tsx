import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';

import { LOGIN_ERROR_MESSAGE, PasswordResetResult, authRedirectUrl } from '@/lib/auth';
import { failureMessage, isNetworkError } from '@/lib/errors';
import { currentResetCode } from '@/lib/resetLink';
import { supabase } from '@/lib/supabaseClient';

type AuthContextValue = {
  loading: boolean;
  /** 再設定メールのリンクから開いた状態。このときだけ新しいパスワードを決められる */
  passwordRecovery: boolean;
  /** パスワードを更新した直後。次の画面で知らせる */
  passwordUpdated: boolean;
  dismissPasswordUpdated: () => void;
  session: Session | null;
  user: User | null;
  signIn: (params: { email: string; password: string }) => Promise<void>;
  /** 失敗したときは、画面に出す文章を message に入れて投げる */
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<PasswordResetResult>;
  updatePassword: (password: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function isInvalidSessionError(error: { status?: number; message?: string } | null): boolean {
  if (!error) return false;
  if (error.status === 401 || error.status === 403) return true;
  const message = (error.message ?? '').toLowerCase();
  return message.includes('invalid') && (message.includes('jwt') || message.includes('token') || message.includes('session'));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    const init = async () => {
      const resetCode = currentResetCode();
      if (resetCode) {
        // 失敗したとき（期限切れなど）は、今のログインを残したまま続ける
        const { error: resetError } = await supabase.auth.exchangeCodeForSession(resetCode);
        if (!resetError) setPasswordRecovery(true);
      }

      const { data, error } = await supabase.auth.getSession();
      if (error || !data.session) {
        setSession(null);
        setLoading(false);
        return;
      }

      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        if (isInvalidSessionError(userError)) {
          await supabase.auth.signOut();
          setSession(null);
        } else {
          setSession(data.session);
        }
        setLoading(false);
        return;
      }

      setSession({ ...data.session, user: userData.user });
      setLoading(false);
    };
    init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true);
      }
      if (event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        setPasswordRecovery(false);
      }
      setSession(newSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = useCallback(async ({ email, password }: { email: string; password: string }) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      throw new Error(isNetworkError(error) ? failureMessage('ログインに失敗しました', error) : LOGIN_ERROR_MESSAGE);
    }
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    setPasswordRecovery(false);
    setPasswordUpdated(false);
    if (error) throw new Error(failureMessage('ログアウトに失敗しました', error));
  }, []);

  const requestPasswordReset = useCallback(async (email: string): Promise<PasswordResetResult> => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: authRedirectUrl('/reset-password'),
    });
    if (error) {
      return { ok: false, networkError: isNetworkError(error) };
    }
    return { ok: true };
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      throw new Error(
        isNetworkError(error)
          ? failureMessage('パスワードの更新に失敗しました', error)
          : 'パスワードの更新に失敗しました。リンクの有効期限を確認してください。'
      );
    }
    setPasswordRecovery(false);
    setPasswordUpdated(true);
  }, []);

  const dismissPasswordUpdated = useCallback(() => setPasswordUpdated(false), []);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      passwordRecovery,
      passwordUpdated,
      dismissPasswordUpdated,
      session,
      user: session?.user ?? null,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
    }),
    [
      loading,
      passwordRecovery,
      passwordUpdated,
      dismissPasswordUpdated,
      session,
      signIn,
      signOut,
      requestPasswordReset,
      updatePassword,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
