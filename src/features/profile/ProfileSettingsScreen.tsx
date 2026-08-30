import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

import { getProfilePhaseLabel, isIsoDate, sampleGoals, sampleProfile, type DailyGoals, type EditableProfile } from './profileModels';

export type ProfileDestination =
  | 'ABOUT'
  | 'DASI'
  | 'DEVICES'
  | 'NOTIFICATIONS'
  | 'PRIVACY'
  | 'SIX_MINUTE_WALK'
  | 'SUBSCRIPTION'
  | 'WEARABLES';

export interface ProfileSettingsScreenProps {
  readonly initialGoals?: DailyGoals;
  readonly initialProfile?: EditableProfile;
  readonly onNavigate?: (destination: ProfileDestination) => void;
  readonly onSave?: (update: { goals: DailyGoals; profile: EditableProfile }) => void;
  readonly onSignOut?: () => void;
}

interface SettingRowProps {
  readonly detail: string;
  readonly label: string;
  readonly onPress?: () => void;
}

function SettingRow({ detail, label, onPress }: SettingRowProps) {
  return (
    <Pressable accessibilityRole="button" hitSlop={spacing.s4} onPress={onPress} style={styles.settingRow}>
      <View style={styles.settingCopy}>
        <Text allowFontScaling style={styles.settingLabel}>{label}</Text>
        <Text allowFontScaling style={styles.settingDetail}>{detail}</Text>
      </View>
      <Text accessibilityElementsHidden allowFontScaling={false} style={styles.chevron}>›</Text>
    </Pressable>
  );
}

export function ProfileSettingsScreen({
  initialGoals = sampleGoals,
  initialProfile = sampleProfile,
  onNavigate,
  onSave,
  onSignOut,
}: ProfileSettingsScreenProps) {
  const [name, setName] = useState(initialProfile.name);
  const [timeZone, setTimeZone] = useState(initialProfile.timeZone);
  const [surgeryDate, setSurgeryDate] = useState(initialProfile.surgeryDate ?? '');
  const [steps, setSteps] = useState(String(initialGoals.steps));
  const [proteinGrams, setProteinGrams] = useState(String(initialGoals.proteinGrams));
  const [motivationEvents, setMotivationEvents] = useState(String(initialGoals.motivationEvents));
  const [submitted, setSubmitted] = useState(false);
  const goals = useMemo(() => ({
    motivationEvents: Number(motivationEvents),
    proteinGrams: Number(proteinGrams),
    steps: Number(steps),
  }), [motivationEvents, proteinGrams, steps]);
  const validGoals = Object.values(goals).every((value) => Number.isFinite(value) && value > 0);
  const validDate = surgeryDate.length === 0 || isIsoDate(surgeryDate);
  const canSave = name.trim().length > 0 && timeZone.trim().length > 0 && validGoals && validDate;

  const save = () => {
    setSubmitted(true);
    if (!canSave) {
      return;
    }

    onSave?.({
      goals,
      profile: {
        ...initialProfile,
        name: name.trim(),
        surgeryDate: surgeryDate || undefined,
        timeZone: timeZone.trim(),
      },
    });
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="profile-settings-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Профиль</Text>
        <Text allowFontScaling style={styles.subtitle}>Изменения сохраняются локально и могут ожидать синхронизации.</Text>
      </View>

      <Card style={styles.profileCard}>
        <Text allowFontScaling style={styles.cardTitle}>Основные данные</Text>
        <Text allowFontScaling style={styles.email}>{initialProfile.email}</Text>
        <TextInput accessibilityLabel="Имя" onChangeText={setName} style={styles.input} value={name} />
        <TextInput accessibilityLabel="Часовой пояс" onChangeText={setTimeZone} style={styles.input} value={timeZone} />
        <Text allowFontScaling style={styles.fieldHint}>Часовой пояс применяется только к будущим дням; история не пересчитывается автоматически.</Text>
      </Card>

      <Card style={styles.operationCard}>
        <Text allowFontScaling style={styles.cardTitle}>Дата операции</Text>
        <TextInput
          accessibilityLabel="Дата операции в формате год-месяц-день"
          autoCapitalize="none"
          maxLength={10}
          onChangeText={setSurgeryDate}
          placeholder="ГГГГ-ММ-ДД или оставьте пустым"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, submitted && !validDate && styles.inputError]}
          value={surgeryDate}
        />
        <Text allowFontScaling style={styles.phaseLabel}>{getProfilePhaseLabel(surgeryDate || undefined)}</Text>
        {submitted && !validDate ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.error}>Дата должна быть в формате ГГГГ-ММ-ДД.</Text> : null}
      </Card>

      <Card style={styles.goalsCard}>
        <Text allowFontScaling style={styles.cardTitle}>Ежедневные цели</Text>
        <View style={styles.goalFields}>
          <TextInput accessibilityLabel="Цель шагов" keyboardType="numeric" onChangeText={setSteps} style={styles.goalInput} value={steps} />
          <Text allowFontScaling style={styles.goalSuffix}>шагов</Text>
        </View>
        <View style={styles.goalFields}>
          <TextInput accessibilityLabel="Цель белка в граммах" keyboardType="numeric" onChangeText={setProteinGrams} style={styles.goalInput} value={proteinGrams} />
          <Text allowFontScaling style={styles.goalSuffix}>г белка</Text>
        </View>
        <View style={styles.goalFields}>
          <TextInput accessibilityLabel="Цель мотивирующих событий" keyboardType="numeric" onChangeText={setMotivationEvents} style={styles.goalInput} value={motivationEvents} />
          <Text allowFontScaling style={styles.goalSuffix}>события</Text>
        </View>
        {submitted && !validGoals ? <Text accessibilityLiveRegion="polite" allowFontScaling style={styles.error}>Все ежедневные цели должны быть больше нуля.</Text> : null}
      </Card>

      <Button disabled={!canSave} label="Сохранить изменения" onPress={save} />

      <Card style={styles.linksCard}>
        <SettingRow detail="Самооценка повседневной активности" label="Оценка DASI" onPress={() => onNavigate?.('DASI')} />
        <SettingRow detail="Самопроверка противопоказаний перед вводом результата" label="6-минутная ходьба" onPress={() => onNavigate?.('SIX_MINUTE_WALK')} />
        <SettingRow detail="Apple Health или Health Connect" label="Часы и данные здоровья" onPress={() => onNavigate?.('WEARABLES')} />
        <SettingRow detail="Локальное расписание и журнал" label="Уведомления" onPress={() => onNavigate?.('NOTIFICATIONS')} />
        <SettingRow detail="Статус доступа и портал prehablab.ru" label="Подписка" onPress={() => onNavigate?.('SUBSCRIPTION')} />
        <SettingRow detail="Экспорт, удаление и согласия" label="Конфиденциальность и данные" onPress={() => onNavigate?.('PRIVACY')} />
        <SettingRow detail="Доверенные устройства и активные сессии" label="Устройства и сессии" onPress={() => onNavigate?.('DEVICES')} />
        <SettingRow detail="Версия, поддержка и дисклеймер" label="О приложении" onPress={() => onNavigate?.('ABOUT')} />
      </Card>

      <Button label="Выйти из аккаунта" onPress={onSignOut} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cardTitle: { ...typography.h2, color: colors.accent },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  email: { ...typography.bodySmall, color: colors.textTertiary, marginTop: spacing.s4 },
  error: { ...typography.caption, color: colors.accent8, marginTop: spacing.s6 },
  fieldHint: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s8 },
  goalFields: { alignItems: 'center', borderColor: colors.surfaceAlt, borderRadius: radii.r12, borderWidth: 1, flexDirection: 'row', overflow: 'hidden' },
  goalInput: { ...typography.bodyLargeBold, color: colors.accent, flex: 1, minHeight: 56, paddingHorizontal: spacing.s16 },
  goalSuffix: { ...typography.bodySmall, color: colors.textTertiary, paddingHorizontal: spacing.s16 },
  goalsCard: { gap: spacing.s12 },
  input: { ...typography.body, borderColor: colors.surfaceAlt, borderRadius: radii.r12, borderWidth: 1, color: colors.accent, marginTop: spacing.s12, minHeight: 56, paddingHorizontal: spacing.s16 },
  inputError: { borderColor: colors.accent7 },
  linksCard: { paddingVertical: 0 },
  operationCard: { backgroundColor: colors.surface },
  phaseLabel: { ...typography.bodySmall, color: colors.accent3, marginTop: spacing.s8 },
  profileCard: { gap: spacing.s12 },
  settingCopy: { flex: 1 },
  settingDetail: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s2 },
  settingLabel: { ...typography.bodySemibold, color: colors.accent },
  settingRow: { alignItems: 'center', borderBottomColor: colors.surfaceAlt, borderBottomWidth: 1, flexDirection: 'row', gap: spacing.s12, minHeight: 72, paddingVertical: spacing.s12 },
  chevron: { color: colors.accent4, fontSize: 28, lineHeight: 32 },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  title: { ...typography.h1, color: colors.accent },
});
