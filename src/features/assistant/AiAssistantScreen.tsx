import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

import {
  getAssistantGateCopy,
  getAssistantGateReason,
  getSafeMockAssistantResponse,
  type AssistantAccessState,
  type AssistantGateReason,
} from './assistantSafety';

export interface AssistantMessage {
  readonly content: string;
  readonly id: string;
  readonly role: 'AI' | 'USER';
}

export interface AiAssistantScreenProps extends AssistantAccessState {
  readonly initialMessages?: readonly AssistantMessage[];
  readonly onOpenSubscription?: () => void;
  readonly onRequestEmailVerification?: () => void;
  readonly onSendMessage?: (message: string) => void;
}

const suggestions = [
  'Как добавить больше белка в рацион?',
  'Как мягко поддержать привычку ходить?',
  'Какие вопросы задать врачу перед операцией?',
] as const;

function getGateAction(reason: AssistantGateReason): string | undefined {
  if (reason === 'EMAIL_UNVERIFIED') {
    return 'Подтвердить email';
  }

  if (reason === 'PREMIUM_REQUIRED') {
    return 'Открыть подписку';
  }

  return undefined;
}

export function AiAssistantScreen({
  emailVerified,
  initialMessages = [],
  isOnline,
  onOpenSubscription,
  onRequestEmailVerification,
  onSendMessage,
  premiumAccess,
}: AiAssistantScreenProps) {
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<readonly AssistantMessage[]>(initialMessages);
  const [isPreparingReply, setIsPreparingReply] = useState(false);
  const [reduceMotionEnabled, setReduceMotionEnabled] = useState(false);
  const responseTimeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const gateReason = getAssistantGateReason({ emailVerified, isOnline, premiumAccess });
  const canSend = gateReason === 'READY' && draft.trim().length > 0 && !isPreparingReply;
  const gateAction = getGateAction(gateReason);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) {
        setReduceMotionEnabled(enabled);
      }
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotionEnabled);

    return () => {
      mounted = false;
      subscription.remove();
      if (responseTimeout.current) {
        clearTimeout(responseTimeout.current);
      }
    };
  }, []);

  const send = () => {
    const message = draft.trim();
    if (!canSend) {
      return;
    }

    const userMessage: AssistantMessage = { content: message, id: `user-${Date.now()}`, role: 'USER' };
    setMessages((current) => [...current, userMessage]);
    setDraft('');
    setIsPreparingReply(true);
    onSendMessage?.(message);

    const addMockReply = () => {
      const response = getSafeMockAssistantResponse(message);
      setMessages((current) => [...current, { content: response.content, id: `ai-${Date.now()}`, role: 'AI' }]);
      setIsPreparingReply(false);
    };

    if (reduceMotionEnabled) {
      addMockReply();
      return;
    }

    responseTimeout.current = setTimeout(addMockReply, 300);
  };

  const gateActionPress = () => {
    if (gateReason === 'EMAIL_UNVERIFIED') {
      onRequestEmailVerification?.();
    }
    if (gateReason === 'PREMIUM_REQUIRED') {
      onOpenSubscription?.();
    }
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="ai-assistant-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>ИИ-помощник</Text>
        <Text allowFontScaling style={styles.subtitle}>Информационная поддержка привычек и подготовки к разговору с врачом.</Text>
      </View>

      <Card accessible accessibilityLabel="ИИ не ставит диагнозы и не заменяет медицинскую консультацию." style={styles.disclaimerCard}>
        <Text allowFontScaling style={styles.disclaimerTitle}>Безопасные границы</Text>
        <Text allowFontScaling style={styles.disclaimerCopy}>ИИ не ставит диагнозы, не назначает лечение и не определяет срочность состояния. При тревожных симптомах обращайтесь за медицинской помощью.</Text>
      </Card>

      {gateReason !== 'READY' ? (
        <Card accessible accessibilityLabel={getAssistantGateCopy(gateReason)} style={styles.gateCard}>
          <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.gateTitle}>ИИ временно недоступен</Text>
          <Text allowFontScaling style={styles.gateCopy}>{getAssistantGateCopy(gateReason)}</Text>
          {gateAction ? <Button label={gateAction} onPress={gateActionPress} style={styles.gateAction} variant="secondary" /> : null}
        </Card>
      ) : null}

      <View style={styles.messages}>
        {messages.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text allowFontScaling style={styles.emptyTitle}>С чего начать?</Text>
            <Text allowFontScaling style={styles.emptyCopy}>Выберите подсказку или задайте свой вопрос. Не отправляйте пароли, токены или лишние персональные данные.</Text>
            <View style={styles.suggestions}>
              {suggestions.map((suggestion) => (
                <Pressable accessibilityRole="button" key={suggestion} onPress={() => setDraft(suggestion)} style={styles.suggestion}>
                  <Text allowFontScaling style={styles.suggestionLabel}>{suggestion}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        ) : messages.map((message) => (
          <Card accessible accessibilityLabel={`${message.role === 'AI' ? 'Ответ помощника' : 'Ваше сообщение'}: ${message.content}`} key={message.id} style={message.role === 'AI' ? styles.aiMessage : styles.userMessage}>
            <Text allowFontScaling style={message.role === 'AI' ? styles.aiMessageText : styles.userMessageText}>{message.content}</Text>
          </Card>
        ))}
        {isPreparingReply ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.replying}>Готовим безопасный информационный ответ…</Text> : null}
      </View>

      <Card style={[styles.composer, gateReason !== 'READY' && styles.composerDisabled]}>
        <TextInput
          accessibilityLabel="Сообщение ИИ-помощнику"
          editable={gateReason === 'READY'}
          multiline
          onChangeText={setDraft}
          placeholder="Напишите вопрос"
          placeholderTextColor={colors.textTertiary}
          style={styles.composerInput}
          value={draft}
        />
        <Button disabled={!canSend} label="Отправить" onPress={send} style={styles.sendButton} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  aiMessage: { backgroundColor: colors.surface },
  aiMessageText: { ...typography.body, color: colors.accent6 },
  composer: { gap: spacing.s12 },
  composerDisabled: { opacity: 0.4 },
  composerInput: { ...typography.body, borderColor: colors.surfaceAlt, borderRadius: radii.r12, borderWidth: 1, color: colors.accent, minHeight: 100, padding: spacing.s12, textAlignVertical: 'top' },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  disclaimerCard: { backgroundColor: colors.background3 },
  disclaimerCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  disclaimerTitle: { ...typography.h2, color: colors.accent5 },
  emptyCard: { backgroundColor: colors.surface },
  emptyCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  emptyTitle: { ...typography.h2, color: colors.accent3 },
  gateAction: { marginTop: spacing.s12 },
  gateCard: { backgroundColor: colors.background3 },
  gateCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  gateTitle: { ...typography.h2, color: colors.accent5 },
  messages: { gap: spacing.s12 },
  replying: { ...typography.caption, color: colors.textTertiary },
  sendButton: { minHeight: 56 },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  suggestion: { borderColor: colors.accentAlt, borderRadius: radii.r12, borderWidth: 1, minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.s12 },
  suggestionLabel: { ...typography.bodySmall, color: colors.accent3 },
  suggestions: { gap: spacing.s8, marginTop: spacing.s12 },
  title: { ...typography.h1, color: colors.accent },
  userMessage: { backgroundColor: colors.surfaceAlt },
  userMessageText: { ...typography.body, color: colors.accent },
});
