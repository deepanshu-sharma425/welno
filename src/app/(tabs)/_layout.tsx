import { Tabs } from 'expo-router/js-tabs';
import { TabBar, type Tab } from '@/components/TabBar';
import { tap } from '@/lib/haptics';

const tabs: Tab[] = [
  { name: 'index', title: 'Home', active: 'home', idle: 'home-outline' },
  { name: 'workouts', title: 'Workouts', active: 'barbell', idle: 'barbell-outline' },
  { name: 'recovery', title: 'Recovery', active: 'body', idle: 'body-outline' },
  { name: 'food', title: 'Food', active: 'restaurant', idle: 'restaurant-outline' },
  { name: 'stats', title: 'Stats', active: 'stats-chart', idle: 'stats-chart-outline' },
];

export default function TabLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} tabs={tabs} />} screenListeners={{ tabPress: tap }} screenOptions={{ headerShown: false, animation: 'shift' }}>
      {tabs.map(({ name, title }) => <Tabs.Screen key={name} name={name} options={{ title }} />)}
    </Tabs>
  );
}
