import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, paddingAll, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { WidgetData } from '@/lib/widget-data';

/**
 * This week's training, the next workout and the calories left. It runs on its own, without the app, so nothing outside this
 * function can be used in it.
 */
const Today = (props: Partial<WidgetData>, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const { trained = [], target = 0, goal = 0, eaten = 0, streak = 0, accent = '#F0322B' } = props;
  const [bg, ink, muted, empty] = dark ? ['#1A1A1A', '#F4F4F4', '#A3A3A3', '#3A3A3A'] : ['#FFFFFF', '#0B0B0B', '#5C5C5C', '#DEDEDE'];
  const now = new Date();
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = (now.getDay() + 6) % 7;
  const sameWeek = props.monday === key(new Date(now.getFullYear(), now.getMonth(), now.getDate() - today));
  const marks = [0, 1, 2, 3, 4, 5, 6].map((i) => sameWeek && trained[i] === true);
  const done = marks.filter(Boolean).length;
  const left = goal - (props.day === key(now) ? eaten : 0);
  const thousands = (n: number) => String(Math.abs(n)).replace(/\B(?=(\d{3})+$)/g, ',');
  const root = [fillMaxSize(), background(bg), cornerRadius(24), openURL('fitnessapp://'), paddingAll(16)];
  if (!props.loggedIn) {
    return (
      <Column modifiers={root} verticalArrangement="center">
        <Text color={ink} style={{ fontSize: 18, fontWeight: 'bold' }}>Welno</Text>
        <Text color={muted} style={{ fontSize: 14 }}>Open the app to see your week here.</Text>
      </Column>
    );
  }
  return (
    <Column modifiers={root} verticalArrangement="center">
      <Text color={ink} maxLines={1} style={{ fontSize: 18, fontWeight: 'bold' }}>
        {streak ? `${streak} week streak` : `${done} of ${target} ${target === 1 ? 'day' : 'days'} this week`}
      </Text>
      <Spacer modifiers={[height(8)]} />
      <Row>
        {marks.map((on, i) => (
          <Row key={i}>
            <Box modifiers={[size(18, 18), background(on ? accent : i === today ? muted : empty), cornerRadius(9)]} />
            <Spacer modifiers={[width(6)]} />
          </Row>
        ))}
      </Row>
      <Spacer modifiers={[height(10)]} />
      <Text color={ink} maxLines={1} modifiers={[fillMaxWidth()]} style={{ fontSize: 14, fontWeight: '500' }}>Next: {props.next}</Text>
      <Text color={muted} maxLines={1} modifiers={[fillMaxWidth()]} style={{ fontSize: 14 }}>
        {left < 0 ? `${thousands(left)} kcal over today` : `${thousands(left)} kcal left today`}
      </Text>
    </Column>
  );
};

export default createWidget('Today', Today, { loggedIn: false });
