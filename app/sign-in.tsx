import { useState } from 'react';
import { View } from 'react-native';
import { AuthPanel } from '@/components/AuthPanel';
import { Button, Notice, TextField } from '@/components/ui';
import { spacing } from '@/constants/theme';
import { LOGIN_ERROR_MESSAGE, RESET_EMAIL_SENT_MESSAGE, isValidEmail } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';

type Message = { tone: 'error' | 'success'; text: string; invalid?: 'email' | 'password' };

export default function SignInScreen() {
  const { signIn, requestPasswordReset, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const onSignIn = async () => {
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail) || !password) {
      setMessage({
        tone: 'error',
        text: LOGIN_ERROR_MESSAGE,
        invalid: isValidEmail(trimmedEmail) ? 'password' : 'email',
      });
      return;
    }
    setMessage(null);
    setSubmitting(true);
    try {
      await signIn({ email: trimmedEmail, password });
    } catch (e) {
      setMessage({ tone: 'error', text: (e as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  const onForgotPassword = async () => {
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setMessage({
        tone: 'error',
        text: 'メールアドレスを入力してください。再設定リンクの送り先になります。',
        invalid: 'email',
      });
      return;
    }
    setMessage(null);
    setResetting(true);
    try {
      const result = await requestPasswordReset(trimmedEmail);
      if (!result.ok && result.networkError) {
        setMessage({ tone: 'error', text: '送信に失敗しました。ネットワーク接続を確認して、もう一度お試しください。' });
        return;
      }
      setMessage({ tone: 'success', text: `メールを確認してください。${RESET_EMAIL_SENT_MESSAGE}` });
    } finally {
      setResetting(false);
    }
  };

  return (
    <AuthPanel subtitle="アカウントにサインイン">
      <TextField
        label="メールアドレス"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        invalid={message?.invalid === 'email'}
        style={{ minHeight: 48 }}
      />
      <TextField
        label="パスワード"
        secureTextEntry
        autoComplete="current-password"
        value={password}
        onChangeText={setPassword}
        invalid={message?.invalid === 'password'}
        style={{ minHeight: 48 }}
      />
      <Notice tone={message?.tone} message={message?.text} />
      <View style={{ gap: spacing.xs }}>
        <Button title="ログイン" onPress={onSignIn} loading={loading || submitting} />
        <Button
          title="パスワードを忘れた"
          variant="ghost"
          onPress={onForgotPassword}
          loading={resetting}
          disabled={submitting}
        />
      </View>
    </AuthPanel>
  );
}
