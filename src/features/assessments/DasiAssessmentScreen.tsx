import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen } from '@/components';
import { calculateDasiAssessment, type DasiAssessment } from '@/domain/assessment/fitnessAssessment';
import { colors, radii, spacing, typography } from '@/theme';

export type DasiActivityId =
  | 'SELF_CARE'
  | 'WALK_INDOORS'
  | 'WALK_BLOCKS'
  | 'STAIRS_OR_HILL'
  | 'RUN_SHORT_DISTANCE'
  | 'LIGHT_HOUSEWORK'
  | 'MODERATE_HOUSEWORK'
  | 'HEAVY_HOUSEWORK'
  | 'YARDWORK'
  | 'INTIMATE_RELATIONS'
  | 'MODERATE_RECREATION'
  | 'STRENUOUS_SPORTS';

type DasiAnswers = Partial<Record<DasiActivityId, boolean>>;

interface DasiActivity {
  readonly id: DasiActivityId;
  readonly label: string;
  readonly points: number;
}

export interface DasiAssessmentScreenProps {
  initialAnswers?: DasiAnswers;
  onComplete?: (assessment: DasiAssessment) => void;
  onSkip?: () => void;
}

export const dasiActivities: readonly DasiActivity[] = [
  { id: 'SELF_CARE', label: 'Ухаживать за собой: есть, одеваться, мыться, пользоваться туалетом', points: 2.75 },
  { id: 'WALK_INDOORS', label: 'Ходить по дому', points: 1.75 },
  { id: 'WALK_BLOCKS', label: 'Пройти один или два квартала по ровной поверхности', points: 2.75 },
  { id: 'STAIRS_OR_HILL', label: 'Подняться на один лестничный пролёт или на холм', points: 5.5 },
  { id: 'RUN_SHORT_DISTANCE', label: 'Пробежать короткое расстояние', points: 8 },
  { id: 'LIGHT_HOUSEWORK', label: 'Выполнить лёгкую работу по дому, например вытереть пыль или помыть посуду', points: 2.7 },
  { id: 'MODERATE_HOUSEWORK', label: 'Выполнить умеренную работу по дому, например подмести пол или принести продукты', points: 3.5 },
  { id: 'HEAVY_HOUSEWORK', label: 'Выполнить тяжёлую работу по дому, например передвинуть мебель', points: 8 },
  { id: 'YARDWORK', label: 'Заниматься работой во дворе или саду, например сгребать листья или полоть', points: 4.5 },
  { id: 'INTIMATE_RELATIONS', label: 'Вступать в интимные отношения', points: 5.25 },
  { id: 'MODERATE_RECREATION', label: 'Заниматься умеренной активностью для отдыха, например танцами или боулингом', points: 6 },
  { id: 'STRENUOUS_SPORTS', label: 'Заниматься интенсивным спортом, например плаванием или одиночным теннисом', points: 7.5 },
];

function formatRuNumber(value: number, maximumFractionDigits = 2): string {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits }).format(value);
}

export function DasiAssessmentScreen({
  initialAnswers,
  onComplete,
  onSkip,
}: DasiAssessmentScreenProps) {
  const [answers, setAnswers] = useState<DasiAnswers>(() => initialAnswers ?? {});
  const isComplete = dasiActivities.every((activity) => answers[activity.id] !== undefined);
  const score = useMemo(
    () => dasiActivities.reduce((total, activity) => total + (answers[activity.id] ? activity.points : 0), 0),
    [answers],
  );
  const calculation = isComplete ? calculateDasiAssessment(score) : undefined;

  const selectAnswer = (activityId: DasiActivityId, value: boolean) => {
    setAnswers((current) => ({ ...current, [activityId]: value }));
  };

  const complete = () => {
    if (calculation?.ok) {
      onComplete?.(calculation.assessment);
    }
  };

  return (
    <Screen contentContainerStyle={styles.content} scrollable testID="dasi-assessment-screen">
      <View>
        <Text accessibilityRole="header" allowFontScaling style={styles.title}>
          Оценка DASI
        </Text>
        <Text allowFontScaling style={styles.subtitle}>
          Отметьте занятия, которые вы обычно можете выполнять. Ответы помогают получить информационный ориентир.
        </Text>
      </View>

      <Card accessible accessibilityLabel="Оценка DASI является самооценкой и не является допуском к физической нагрузке." style={styles.noticeCard}>
        <Text allowFontScaling style={styles.noticeTitle}>Важно</Text>
        <Text allowFontScaling style={styles.noticeCopy}>
          Вы можете пропустить оценку и выбрать цель шагов позже. Результат не заменяет консультацию врача.
        </Text>
      </Card>

      <View style={styles.questions}>
        {dasiActivities.map((activity, index) => {
          const answer = answers[activity.id];

          return (
            <Card key={activity.id} style={styles.questionCard}>
              <Text allowFontScaling style={styles.questionNumber}>
                {index + 1} из {dasiActivities.length}
              </Text>
              <Text allowFontScaling style={styles.question}>
                Можете ли вы {activity.label.charAt(0).toLocaleLowerCase('ru-RU') + activity.label.slice(1)}?
              </Text>
              <View accessibilityRole="radiogroup" style={styles.answerRow}>
                <Pressable
                  accessibilityLabel={`Да: ${activity.label}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: answer === true }}
                  onPress={() => selectAnswer(activity.id, true)}
                  style={[styles.answerButton, answer === true && styles.answerButtonSelected]}
                >
                  <Text allowFontScaling style={[styles.answerLabel, answer === true && styles.answerLabelSelected]}>
                    Да
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityLabel={`Нет: ${activity.label}`}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: answer === false }}
                  onPress={() => selectAnswer(activity.id, false)}
                  style={[styles.answerButton, answer === false && styles.answerButtonSelected]}
                >
                  <Text allowFontScaling style={[styles.answerLabel, answer === false && styles.answerLabelSelected]}>
                    Нет
                  </Text>
                </Pressable>
              </View>
            </Card>
          );
        })}
      </View>

      <Card style={styles.resultCard}>
        <View accessibilityLiveRegion="polite">
          <Text allowFontScaling style={styles.resultTitle}>Предварительный результат</Text>
          {calculation?.ok ? (
            <>
              <Text allowFontScaling style={styles.resultMetric}>DASI: {formatRuNumber(calculation.assessment.dasiScore)}</Text>
              <Text allowFontScaling style={styles.resultCopy}>
                VO₂peak: {formatRuNumber(calculation.assessment.vo2PeakMlKgMin)} мл/кг/мин · MET: {formatRuNumber(calculation.assessment.mets)}
              </Text>
              <Text allowFontScaling style={styles.recommendation}>
                Информационный ориентир для цели: {formatRuNumber(calculation.assessment.recommendedDailySteps)} шагов в день
              </Text>
            </>
          ) : (
            <Text allowFontScaling style={styles.resultCopy}>
              Ответьте на все вопросы, чтобы увидеть результат. Можно выбрать «Нет», если занятие вам не подходит.
            </Text>
          )}
          <Text allowFontScaling style={styles.disclaimer}>
            Результат носит информационный характер и не является допуском к физической нагрузке.
          </Text>
        </View>
      </Card>

      <Button disabled={!calculation?.ok} label="Сохранить оценку" onPress={complete} />
      <Button label="Пропустить DASI" onPress={onSkip} variant="secondary" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  answerButton: {
    alignItems: 'center',
    borderColor: colors.surfaceAlt,
    borderRadius: radii.pill,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: spacing.s12,
  },
  answerButtonSelected: {
    backgroundColor: colors.accentAlt,
    borderColor: colors.accentAlt,
  },
  answerLabel: { ...typography.bodySemibold, color: colors.accent },
  answerLabelSelected: { color: colors.background },
  answerRow: { flexDirection: 'row', gap: spacing.s8, marginTop: spacing.s12 },
  content: { gap: spacing.s16, paddingTop: spacing.s24 },
  disclaimer: { ...typography.caption, color: colors.textTertiary, marginTop: spacing.s12 },
  noticeCard: { backgroundColor: colors.surface },
  noticeCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  noticeTitle: { ...typography.bodySemibold, color: colors.accent3 },
  question: { ...typography.bodySemibold, color: colors.accent, marginTop: spacing.s4 },
  questionCard: { padding: spacing.s16 },
  questionNumber: { ...typography.caption, color: colors.textTertiary },
  questions: { gap: spacing.s12 },
  recommendation: { ...typography.bodySemibold, color: colors.accent3, marginTop: spacing.s8 },
  resultCard: { backgroundColor: colors.surface },
  resultCopy: { ...typography.bodySmall, color: colors.accent6, marginTop: spacing.s4 },
  resultMetric: { ...typography.bodyLargeBold, color: colors.accent3, marginTop: spacing.s8 },
  resultTitle: { ...typography.h2, color: colors.accent },
  subtitle: { ...typography.body, color: colors.textTertiary, marginTop: spacing.s4 },
  title: { ...typography.h1, color: colors.accent },
});
