import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { colors, radii, spacing, typography } from '@/theme';

import { SyncStatus, dateToInputValue, type SyncState } from './components';

export interface ProteinManualEntry {
  date: string;
  description: string;
  proteinGrams: number;
}

export interface ProteinManualEntryScreenProps {
  initialEntry?: Partial<ProteinManualEntry>;
  onDiscard?: () => void;
  onSave?: (entry: ProteinManualEntry) => void;
}

export function ProteinManualEntryScreen({ initialEntry, onDiscard, onSave }: ProteinManualEntryScreenProps) {
  const [date, setDate] = useState(initialEntry?.date ?? dateToInputValue(new Date()));
  const [description, setDescription] = useState(initialEntry?.description ?? '');
  const [proteinGrams, setProteinGrams] = useState(
    initialEntry?.proteinGrams === undefined ? '' : String(initialEntry.proteinGrams),
  );
  const [syncState, setSyncState] = useState<SyncState>('LOCAL');
  const parsedProtein = Number(proteinGrams.replace(',', '.'));
  const isValid = Number.isFinite(parsedProtein) && parsedProtein > 0 && description.trim().length > 0;

  const save = () => {
    if (!isValid) {
      Alert.alert('Проверьте запись', 'Укажите название приёма пищи и количество белка больше нуля.');
      return;
    }

    const entry = { date, description: description.trim(), proteinGrams: parsedProtein };
    setSyncState('PENDING');
    onSave?.(entry);
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="protein-manual-entry-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>Добавить белок</Text>
        <Text allowFontScaling style={styles.subtitle}>Запись сохранится на устройстве, даже если нет сети.</Text>
      </View>

      <Card style={styles.formCard}>
        <Text allowFontScaling style={styles.label}>Дата</Text>
        <TextInput
          accessibilityLabel="Дата записи"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          onChangeText={setDate}
          placeholder="ДД.ММ.ГГГГ"
          placeholderTextColor={colors.textTertiary}
          style={styles.input}
          value={date}
        />

        <Text allowFontScaling style={styles.label}>Приём пищи или продукт</Text>
        <TextInput
          accessibilityLabel="Приём пищи или продукт"
          maxLength={100}
          onChangeText={setDescription}
          placeholder="Например, творог с ягодами"
          placeholderTextColor={colors.textTertiary}
          style={styles.input}
          value={description}
        />

        <Text allowFontScaling style={styles.label}>Белок, г</Text>
        <TextInput
          accessibilityLabel="Количество белка в граммах"
          keyboardType="decimal-pad"
          maxLength={6}
          onChangeText={setProteinGrams}
          placeholder="0"
          placeholderTextColor={colors.textTertiary}
          style={styles.input}
          value={proteinGrams}
        />
        <Text allowFontScaling style={styles.hint}>Укажите оценку в граммах. Её можно изменить позже.</Text>
        <SyncStatus detail="черновик доступен только на этом устройстве" state={syncState} style={styles.sync} />
      </Card>

      <Button label="Сохранить запись" onPress={save} />
      <Button label="Не сохранять" onPress={onDiscard} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  formCard: { gap: spacing.s8 },
  hint: { ...typography.caption, color: colors.textTertiary },
  input: {
    ...typography.body,
    borderColor: colors.surfaceAlt,
    borderRadius: radii.r12,
    borderWidth: 1,
    color: colors.textPrimary,
    minHeight: 56,
    paddingHorizontal: spacing.s16,
  },
  label: { ...typography.bodySemibold, color: colors.accent, marginTop: spacing.s8 },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  sync: { marginTop: spacing.s8 },
  title: { ...typography.h1, color: colors.accent },
});
