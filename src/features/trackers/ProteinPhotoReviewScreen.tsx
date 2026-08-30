import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

import { SyncStatus, type SyncState } from './components';

export type ProteinPhotoStage = 'CHECKING' | 'ESTIMATING' | 'OFFLINE' | 'REVIEW';

export interface ProteinPhotoReviewScreenProps {
  initialEstimatedProteinGrams?: number;
  initialStage?: ProteinPhotoStage;
  onDiscard?: () => void;
  onSave?: (proteinGrams: number) => void;
}

const stagePresentation: Record<ProteinPhotoStage, { detail: string; title: string }> = {
  CHECKING: { detail: 'Проверяем фото. Это может занять несколько секунд.', title: 'Проверяем фото' },
  ESTIMATING: { detail: 'Готовим оценку белка. Не закрывайте экран, черновик сохранён.', title: 'Готовим оценку' },
  OFFLINE: { detail: 'Для оценки по фото нужна сеть. Фото и черновик остаются на устройстве.', title: 'Ожидаем подключения к сети' },
  REVIEW: { detail: 'Проверьте оценку и при необходимости исправьте её перед сохранением.', title: 'Проверьте результат' },
};

export function ProteinPhotoReviewScreen({
  initialEstimatedProteinGrams = 27,
  initialStage = 'REVIEW',
  onDiscard,
  onSave,
}: ProteinPhotoReviewScreenProps) {
  const [stage, setStage] = useState<ProteinPhotoStage>(initialStage);
  const [proteinGrams, setProteinGrams] = useState(String(initialEstimatedProteinGrams));
  const [syncState, setSyncState] = useState<SyncState>('LOCAL');
  const [reduceMotionEnabled, setReduceMotionEnabled] = useState(false);
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([]);
  const parsedProtein = Number(proteinGrams.replace(',', '.'));
  const isReadyForReview = stage === 'REVIEW';
  const canSave = isReadyForReview && Number.isFinite(parsedProtein) && parsedProtein > 0;

  useEffect(() => {
    let isMounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (isMounted) {
        setReduceMotionEnabled(enabled);
      }
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotionEnabled);

    return () => {
      isMounted = false;
      subscription.remove();
      timeouts.current.forEach(clearTimeout);
    };
  }, []);

  const prepareSampleReview = () => {
    timeouts.current.forEach(clearTimeout);
    timeouts.current = [];
    setStage('CHECKING');
    if (reduceMotionEnabled) {
      setStage('REVIEW');
      return;
    }

    timeouts.current = [
      setTimeout(() => setStage('ESTIMATING'), 250),
      setTimeout(() => setStage('REVIEW'), 500),
    ];
  };

  const save = () => {
    if (!canSave) {
      return;
    }

    setSyncState('PENDING');
    onSave?.(parsedProtein);
  };

  const presentation = stagePresentation[stage];

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="protein-photo-review-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Белок по фото</Text>
        <Text allowFontScaling style={styles.subtitle}>ИИ даёт только предварительную оценку — решение всегда за вами.</Text>
      </View>

      <Card accessible accessibilityLabel={`${presentation.title}. ${presentation.detail}`} style={styles.photoCard}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.photoPlaceholder}>
          <Text allowFontScaling={false} style={styles.photoSymbol}>▧</Text>
          <Text allowFontScaling style={styles.photoPlaceholderText}>Фото блюда</Text>
        </View>
        <Text allowFontScaling style={styles.stageTitle}>{presentation.title}</Text>
        <Text allowFontScaling style={styles.stageDetail}>{presentation.detail}</Text>
        {stage === 'OFFLINE' ? <Button label="Повторить при появлении сети" onPress={prepareSampleReview} style={styles.retry} variant="secondary" /> : null}
        {(stage === 'CHECKING' || stage === 'ESTIMATING') ? <Text accessibilityLiveRegion="polite" style={styles.waiting}>Статус обработки обновится здесь</Text> : null}
      </Card>

      <Card style={[styles.reviewCard, !isReadyForReview && styles.disabledCard]}>
        <Text allowFontScaling style={styles.reviewTitle}>Оценка белка</Text>
        <TextInput
          accessibilityLabel="Оценка белка в граммах. Перед сохранением вы можете исправить значение"
          editable={isReadyForReview}
          keyboardType="decimal-pad"
          maxLength={6}
          onChangeText={setProteinGrams}
          placeholder="0"
          placeholderTextColor={colors.textTertiary}
          style={styles.input}
          value={proteinGrams}
        />
        <Text allowFontScaling style={styles.reviewHint}>
          Ничего не будет записано и Hit Points не изменятся, пока вы не подтвердите это значение.
        </Text>
        <SyncStatus detail="после подтверждения запись будет ждать синхронизации" state={syncState} style={styles.sync} />
      </Card>

      <Button disabled={!canSave} label="Подтвердить и сохранить" onPress={save} />
      <Button label="Не сохранять" onPress={onDiscard} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  disabledCard: { opacity: 0.4 },
  input: {
    ...typography.display,
    borderColor: colors.surfaceAlt,
    borderRadius: radii.r12,
    borderWidth: 1,
    color: colors.accent,
    marginTop: spacing.s12,
    minHeight: 56,
    paddingHorizontal: spacing.s16,
  },
  photoCard: { alignItems: 'center', backgroundColor: colors.surface, paddingVertical: spacing.s20 },
  photoPlaceholder: { alignItems: 'center', backgroundColor: colors.surfaceAlt, borderRadius: radii.r16, height: 132, justifyContent: 'center', width: '100%' },
  photoPlaceholderText: { ...typography.caption, color: colors.textTertiary },
  photoSymbol: { color: colors.accent4, fontSize: 40, lineHeight: 44 },
  retry: { alignSelf: 'stretch', marginTop: spacing.s16 },
  reviewCard: { backgroundColor: colors.background },
  reviewHint: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s8 },
  reviewTitle: { ...typography.h2, color: colors.accent },
  stageDetail: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4, textAlign: 'center' },
  stageTitle: { ...typography.h2, color: colors.accent, marginTop: spacing.s16, textAlign: 'center' },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  sync: { marginTop: spacing.s12 },
  title: { ...typography.h1, color: colors.accent },
  waiting: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s12 },
});
