import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Notice, Screen, TextField } from '@/components/ui';
import { colors, fonts, spacing, typography } from '@/constants/theme';
import { LOGIN_ERROR_MESSAGE, RESET_EMAIL_SENT_MESSAGE, isValidEmail } from '@/lib/auth';
import { useAuth } from '@/providers/AuthProvider';
import { useIsCompact } from '@/hooks/useIsCompact';

type Message = { tone: 'error' | 'success'; text: string; invalid?: 'email' | 'password' };

export default function SignInScreen() {
  const { signIn, requestPasswordReset, loading } = useAuth();
  const compact = useIsCompact();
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
    <Screen>
      <View style={styles.panel}>
        <Text style={[styles.brand, compact && styles.brandCompact]}>
          <Text style={styles.brandAccent}>家計簿</Text>
        </Text>
        <Text style={styles.subtitle}>アカウントにサインイン</Text>
        <TextField
          label="メールアドレス"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="メールアドレス"
          value={email}
          onChangeText={setEmail}
          invalid={message?.invalid === 'email'}
        />
        <TextField
          label="パスワード"
          secureTextEntry
          autoComplete="password"
          placeholder="パスワード"
          value={password}
          onChangeText={setPassword}
          invalid={message?.invalid === 'password'}
        />
        <Notice tone={message?.tone} message={message?.text} />
        <Button title="ログイン" onPress={onSignIn} loading={loading || submitting} />
        <Button
          title="パスワードを忘れた"
          variant="ghost"
          onPress={onForgotPassword}
          loading={resetting}
          disabled={submitting}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  panel: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.base,
    maxWidth: 420,
    alignSelf: 'center',
    width: '100%',
    paddingBottom: 80,
  },
  brand: {
    fontFamily: fonts.sans,
    fontSize: typography.displayLg.fontSize,
    fontWeight: typography.displayLg.fontWeight,
    letterSpacing: typography.displayLg.letterSpacing,
    color: colors.ink,
  },
  brandCompact: {
    fontSize: 32,
    letterSpacing: -0.5,
  },
  brandAccent: {
    color: colors.primary,
    fontWeight: '400',
  },
  subtitle: {
    fontFamily: fonts.sans,
    fontSize: typography.bodyMd.fontSize,
    color: colors.body,
    marginBottom: spacing.xs,
  },
});
