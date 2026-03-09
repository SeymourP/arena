import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Text, View, StyleSheet, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import EventsListScreen from './screens/EventsListScreen';
import EventDetailScreen from './screens/EventDetailScreen';

const ResultsStack = createNativeStackNavigator();

function ResultsNavigator() {
  return (
    <ResultsStack.Navigator screenOptions={{ headerShown: false }}>
      <ResultsStack.Screen name="EventsList" component={EventsListScreen} />
      <ResultsStack.Screen name="EventDetail" component={EventDetailScreen} />
    </ResultsStack.Navigator>
  );
}

function FeedScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>📡 FEED</Text>
      <Text style={styles.sub}>Upcoming fights & news go here</Text>
    </View>
  );
}

function GoatsScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>🐐 GOATs</Text>
      <Text style={styles.sub}>GOAT debates go here</Text>
    </View>
  );
}

function LeagueScreen() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>🏆 LEAGUE</Text>
      <Text style={styles.sub}>Prediction league goes here</Text>
    </View>
  );
}

const Tab = createBottomTabNavigator();

export default function App() {
  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <Tab.Navigator
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              backgroundColor: '#0D0F12',
              borderTopColor: '#1E2025',
              borderTopWidth: 1,
              height: Platform.OS === 'android' ? 90 : 72,
              paddingBottom: Platform.OS === 'android' ? 30 : 8,
              paddingTop: 8,
            },
            tabBarActiveTintColor: '#C8A96E',
            tabBarInactiveTintColor: '#555',
            tabBarLabelStyle: {
              fontFamily: 'Courier New',
              fontSize: 10,
              letterSpacing: 1,
            },
          }}
        >
          <Tab.Screen name="Feed" component={FeedScreen} options={{ tabBarLabel: 'FEED' }} />
          <Tab.Screen name="Results" component={ResultsNavigator} options={{ tabBarLabel: 'RESULTS' }} />
          <Tab.Screen name="GOATs" component={GoatsScreen} options={{ tabBarLabel: 'GOATs' }} />
          <Tab.Screen name="League" component={LeagueScreen} options={{ tabBarLabel: 'LEAGUE' }} />
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#07080A', alignItems: 'center', justifyContent: 'center', gap: 12 },
  title: { fontSize: 32, fontWeight: '800', letterSpacing: 3, color: '#C8A96E' },
  sub: { fontSize: 13, color: '#555', fontStyle: 'italic' },
});