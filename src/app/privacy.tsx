import { View } from 'react-native';
import { router } from 'expo-router';
import type { Metadata } from 'expo-router/server';
import { Card, IconButton, Screen, T } from '@/components/ui';
import { space, useTheme } from '@/theme';

export const generateMetadata = (): Metadata => ({ title: 'Privacy policy | Welno', description: 'What the Welno workout and food log stores about you, and why.' });

/** Who to ask about their data. Shown to everyone. */
const CONTACT = 'chuiwaldeepanshu@gmail.com';
const UPDATED = '31 December 2026';

/** Keep this true: change it whenever the app starts to store or share something else. */
const parts: { title: string; points: string[] }[] = [
  { title: 'What we store', points: [
    'Your account: name, email and password. The password is scrambled, so nobody can read it.',
    'What you enter: age, sex, height, weight, goals, equipment, workouts, plans, routines, food, body measurements and your notes.',
    'How many steps you took each day, if you let Welno read them from Health Connect. We keep them so that you can look back at every day, also on another phone or the web.',
    'For each login: the IP address and the type of browser or phone, to keep accounts safe.',
  ] },
  { title: 'If you use Google', points: [
    'Google gives us your name, your email, the address of your profile picture, an ID for your account and login keys. We use them only to log you in and show your name.',
    'We never see your Google password, and we can’t read your Gmail, Drive or anything else.',
    'We don’t sell this data, use it for ads or train AI with it.',
  ] },
  { title: 'What stays on your device', points: [
    'Sleep, resting heart rate and heart rate variability, which Welno reads from Health Connect if you allow it. They are used only to show how ready you are to train.',
    'Progress photos, water, your talks with the coach and how the app looks.',
  ] },
  { title: 'Photos, voice and questions to the coach', points: [
    'These are optional. Before you use one, Welno asks if you agree to send it to Groq, an AI company.',
    'For a meal, Groq gets the photo or the recording. We don’t keep either one.',
    'For a question, Groq gets what you wrote with your recent workouts, food, weight, height, age, sex and goals. It doesn’t get your name, email, progress photos, steps, sleep or heart rate.',
  ] },
  { title: 'Who else handles it', points: [
    'Expo runs our server. Neon keeps our database, in the United States.',
    'The Android app asks Expo for a newer version when it opens. Expo gets the IP address, the version of the app, a random number made for that installation and, if the app couldn’t open last time, the error. None of it is tied to your account.',
    'Only when you request a workout note, Groq receives the workout, score, goal and previous session from the same plan. Welno does not include your account name or email. Avoid putting personal information in workout names.',
    'Brevo sends the email when you forget your password. It gets your email address.',
    'Open Food Facts gets the number of a barcode you scan.',
    'We don’t sell your data or share it with anyone else. There are no ads and no trackers.',
  ] },
  { title: 'Cookies', points: ['The website uses cookies only to log you in and keep you logged in.'] },
  { title: 'Seeing or deleting your data', points: [
    'We keep your data for as long as you have an account.',
    'In Settings you can save a copy of your workouts, food, measurements and steps.',
    'In Settings, or at welno.expo.app/delete-account, you can delete your account and everything in it at once. Progress photos are deleted when you do it in the app.',
    'You can also write to us from the email you log in with.',
  ] },
];

/** Open to everyone, also without an account. */
export default function PrivacyScreen() {
  const { colors } = useTheme();
  return (
    <Screen hue="accent" bottomInset rising>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <IconButton name="arrow-back" label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <T variant="title">Privacy policy</T>
      </View>
      <T color={colors.muted}>Welno is a workout and food log. This page says what it stores about you, and why. Last changed on {UPDATED}.</T>
      {parts.map(({ title, points }) => (
        <Card key={title} style={{ gap: space.md }}>
          <T variant="heading">{title}</T>
          {points.map((p) => <T key={p}>{p}</T>)}
        </Card>
      ))}
      <Card style={{ gap: space.md }}>
        <T variant="heading">Contact</T>
        <T selectable>{CONTACT}</T>
      </Card>
    </Screen>
  );
}
