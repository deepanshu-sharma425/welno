import { Tabs } from 'expo-router/js-tabs';
import { TabBar, type Tab } from '@/components/TabBar';
import { tap } from '@/lib/haptics';

const tabs: Tab[] = [
  { name: 'index', title: 'Home', hue: 'accent', active: 'home', idle: 'home-outline' },
  { name: 'workouts', title: 'Workouts', hue: 'violet', active: 'barbell', idle: 'barbell-outline' },
  { name: 'recovery', title: 'Recovery', hue: 'pink', active: 'body', idle: 'body-outline' },
  { name: 'food', title: 'Food', hue: 'green', active: 'restaurant', idle: 'restaurant-outline' },
  { name: 'stats', title: 'Stats', hue: 'blue', active: 'stats-chart', idle: 'stats-chart-outline' },
];

export default function TabLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} tabs={tabs} />} screenListeners={{ tabPress: tap }} screenOptions={{ headerShown: false, animation: 'shift' }}>
      {tabs.map(({ name, title }) => <Tabs.Screen key={name} name={name} options={{ title }} />)}
    </Tabs>
  );
}
