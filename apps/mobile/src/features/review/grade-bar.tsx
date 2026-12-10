import { GRADES, type Grade, type SrsState, previewIntervals } from '@marginalia/core';
import { Pressable, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui/txt';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const LABELS: Record<Grade, string> = { again: 'Again', hard: 'Hard', good: 'Good', easy: 'Easy' };

interface GradeBarProps {
  srs: SrsState;
  onGrade: (grade: Grade) => void;
}

export function GradeBar({ srs, onGrade }: GradeBarProps) {
  const theme = useTheme();
  const intervals = previewIntervals(srs);
  return (
    <View style={styles.row}>
      {GRADES.map((grade) => (
        <Pressable
          key={grade}
          accessibilityRole="button"
          accessibilityLabel={`${LABELS[grade]}, next review in ${intervals[grade]}`}
          onPress={() => onGrade(grade)}
          style={({ pressed }) => [
            styles.button,
            { borderColor: theme[grade], backgroundColor: pressed ? theme.surfaceSunken : theme.surface },
            // "Good" is the expected answer, so it gets the most room.
            grade === 'good' && styles.wide,
          ]}>
          <Txt color={grade} style={styles.label}>
            {LABELS[grade]}
          </Txt>
          <Txt variant="caption">{intervals[grade]}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.two },
  button: {
    flex: 1,
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.medium,
    borderWidth: 1,
    borderBottomWidth: 3,
  },
  wide: { flex: 1.5 },
  label: { fontWeight: '700' },
});
