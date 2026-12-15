import { Redirect, Tabs } from 'expo-router';
import { Text } from 'react-native';
import { BookOpen, PlusCircle, Sparkles } from 'lucide-react-native';
import { useAuth } from '@/lib/auth';
import { usePlan } from '@/hooks/usePlan';

function TabIcon({ color, focused, children }: { color: string; focused: boolean; children: React.ReactNode }) {
  return (
    <Text style={{ color, fontSize: 10, opacity: focused ? 1 : 0.7 }}>{children}</Text>
  );
}

export default function TabsLayout() {
  const { session, loading } = useAuth();
  const { plan } = usePlan();

  if (!loading && !session) {
    return <Redirect href="/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#D97706',
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: {
          backgroundColor: '#FFFDF8',
          borderTopColor: '#EDE7DB',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '日記',
          tabBarIcon: ({ color, focused }) => <BookOpen size={22} color={color} strokeWidth={focused ? 2.4 : 2} />,
        }}
      />
      <Tabs.Screen
        name="write"
        options={{
          title: '書く',
          tabBarIcon: ({ color, focused }) => <PlusCircle size={22} color={color} strokeWidth={focused ? 2.4 : 2} />,
        }}
      />
      <Tabs.Screen
        name="upgrade"
        options={{
          title: plan === 'premium' ? 'プレミアム' : 'アップグレード',
          tabBarIcon: ({ color, focused }) => <Sparkles size={22} color={color} strokeWidth={focused ? 2.4 : 2} />,
        }}
      />
    </Tabs>
  );
}
