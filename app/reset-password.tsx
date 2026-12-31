import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AuthPanel } from '@/components/AuthPanel';
import { AppText, Button, Notice, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { MIN_PASSWORD_LENGTH, validatePassword } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';

type FormError = { text: string; invalid?: 'password' | 'confirm' };

export default function ResetPasswordScreen() {
  const { updatePassword, passwordRecovery, session, loading, signOut } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FormError | null>(null);

  const canReset = passwordRecovery || !!session;

  const onSubmit = async () => {
    const passwordError = validatePassword(password);
    if (passwordError) {
      setError({ text: passwordError, invalid: 'password' });
      return;
    }
    if (password !== confirm) {
      setError({ text: '確認用パスワードが一致しません', invalid: 'confirm' });
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await updatePassword(password);
      router.replace({ pathname: '/(tabs)/add', params: { notice: 'password-updated' } });
    } catch (e) {
      setError({ text: (e as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  const onBackToSignIn = async () => {
    setError(null);
    try {
      if (session) await signOut();
      router.replace('/sign-in');
    } catch (e) {
      setError({ text: (e as Error).message });
    }
  };

  const backButton = <Button title="ログイン画面へ" variant="ghost" onPress={onBackToSignIn} />;

  if (!canReset && !loading) {
    return (
      <AuthPanel subtitle="新しいパスワードを設定">
        <AppText variant="body" color="body">
          メールの再設定リンクから開いてください。期限切れの場合はログイン画面から再度リクエストできます。
        </AppText>
        <Notice message={error?.text} />
        {backButton}
      </AuthPanel>
    );
  }

  return (
    <AuthPanel subtitle="新しいパスワードを設定">
      <TextField
        label="新しいパスワード"
        secureTextEntry
        autoComplete="new-password"
        placeholder={`${MIN_PASSWORD_LENGTH}文字以上`}
        value={password}
        onChangeText={setPassword}
        invalid={error?.invalid === 'password'}
        style={{ minHeight: 48 }}
      />
      <TextField
        label="パスワード（確認）"
        secureTextEntry
        autoComplete="new-password"
        placeholder="もう一度入力"
        value={confirm}
        onChangeText={setConfirm}
        invalid={error?.invalid === 'confirm'}
        style={{ minHeight: 48 }}
      />
      <Notice message={error?.text} />
      <View style={{ gap: spacing.xs }}>
        <Button title="パスワードを更新" onPress={onSubmit} loading={loading || submitting} />
        {backButton}
      </View>
    </AuthPanel>
  );
}
