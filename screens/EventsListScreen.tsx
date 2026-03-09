import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView as SafeAreaViewContext } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { supabase } from '../lib/supabase';

interface Event {
  id: string;
  name: string;
  date: string;
  promotion: string;
  location: string;
  event_url: string;
  fight_count?: number;
}

const FILTERS = ['All', 'UFC', 'Boxing'] as const;
type Filter = typeof FILTERS[number];

function EventCard({ event, onPress }: { event: Event; onPress: () => void }) {
  const date = new Date(event.date);
  const formattedDate = date.toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  });

  const isRecent = (Date.now() - date.getTime()) < 7 * 24 * 60 * 60 * 1000;

  return (
    <TouchableOpacity style={styles.eventCard} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.eventCardLeft}>
        <View style={styles.eventTagsRow}>
          <View style={styles.promotionTag}>
            <Text style={styles.promotionTagText}>{event.promotion}</Text>
          </View>
          {isRecent && (
            <View style={styles.recentTag}>
              <Text style={styles.recentTagText}>● RECENT</Text>
            </View>
          )}
        </View>
        <Text style={styles.eventName}>{event.name}</Text>
        <Text style={styles.eventMeta}>
          {formattedDate}
          {event.location ? ` · ${event.location}` : ''}
        </Text>
        {event.fight_count !== undefined && (
          <Text style={styles.fightCount}>{event.fight_count} fights</Text>
        )}
      </View>
      <View style={styles.eventCardRight}>
        <Text style={styles.chevron}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

export default function EventsListScreen() {
  const navigation = useNavigation<any>();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('All');

  const fetchEvents = async () => {
    try {
      setError(null);

      // Fetch events
      let query = supabase
        .from('events')
        .select('*')
        .order('date', { ascending: false })
        .limit(20);

      if (filter !== 'All') {
        query = query.eq('promotion', filter);
      }

      const { data: eventsData, error: eventsError } = await query;
      if (eventsError) throw eventsError;
      if (!eventsData) return;

      // Get fight counts for each event
      const eventIds = eventsData.map(e => e.id);
      const { data: fightsData } = await supabase
        .from('fights')
        .select('event_id')
        .in('event_id', eventIds);

      // Count fights per event
      const countMap: Record<string, number> = {};
      fightsData?.forEach(f => {
        countMap[f.event_id] = (countMap[f.event_id] || 0) + 1;
      });

      const eventsWithCounts = eventsData.map(e => ({
        ...e,
        fight_count: countMap[e.id] || 0,
      }));

      setEvents(eventsWithCounts);
    } catch (err: any) {
      setError(err.message || 'Failed to load events');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [filter]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchEvents();
  };

  return (
    <SafeAreaViewContext style={styles.safe} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#07080A" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.logoRow}>
          <Text style={styles.logo}>ARENA</Text>
          <Text style={styles.logoSub}>META</Text>
        </View>
        <View style={styles.livePill}>
          <Text style={styles.liveDot}>●</Text>
          <Text style={styles.liveText}>UFC</Text>
        </View>
      </View>

      {/* Title */}
      <View style={styles.titleBlock}>
        <Text style={styles.title}>EVENTS</Text>
        <Text style={styles.subtitle}>Tap an event to see spoiler-free results</Text>
      </View>

      {/* Filter chips */}
      <View style={styles.filterRow}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.filterChip, filter === f && styles.filterChipActive]}
            onPress={() => setFilter(f)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterChipText, filter === f && styles.filterChipTextActive]}>
              {f === 'UFC' ? '🥋 UFC' : f === 'Boxing' ? '🥊 Boxing' : '⚡ All'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color="#C8A96E" size="large" />
          <Text style={styles.loadingText}>Loading events...</Text>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchEvents}>
            <Text style={styles.retryBtnText}>RETRY</Text>
          </TouchableOpacity>
        </View>
      ) : events.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>No events found</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#C8A96E" />
          }
        >
          {events.map(event => (
            <EventCard
              key={event.id}
              event={event}
              onPress={() => navigation.navigate('EventDetail', { event })}
            />
          ))}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </SafeAreaViewContext>
  );
}

const C = {
  bg: '#07080A', surface: '#0D0F12', border: '#1E2025',
  gold: '#C8A96E', goldDim: 'rgba(200,169,110,0.1)',
  goldBorder: 'rgba(200,169,110,0.25)',
  text: '#E8E4DC', muted: '#888', dim: '#555', faint: '#333',
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  logoRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  logo: { fontSize: 24, fontWeight: '900', letterSpacing: 4, color: C.gold },
  logoSub: { fontFamily: 'Courier New', fontSize: 8, color: C.dim, letterSpacing: 2 },
  livePill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: C.goldDim, borderWidth: 1, borderColor: C.goldBorder,
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 3,
  },
  liveDot: { fontSize: 8, color: '#E8733A' },
  liveText: { fontFamily: 'Courier New', fontSize: 10, color: C.gold, letterSpacing: 1 },
  titleBlock: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 },
  title: { fontSize: 34, fontWeight: '900', letterSpacing: 3, color: C.text },
  subtitle: { fontSize: 12, color: C.dim, fontStyle: 'italic', marginTop: 4 },
  filterRow: {
    flexDirection: 'row', paddingHorizontal: 16,
    paddingVertical: 10, gap: 8,
    borderBottomWidth: 1, borderBottomColor: '#111316',
  },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: 3, borderWidth: 1, borderColor: C.border,
  },
  filterChipActive: { borderColor: C.gold, backgroundColor: C.goldDim },
  filterChipText: { fontFamily: 'Courier New', fontSize: 11, color: C.dim, letterSpacing: 0.5 },
  filterChipTextActive: { color: C.gold },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 8 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontFamily: 'Courier New', fontSize: 11, color: C.dim, letterSpacing: 1 },
  errorText: { fontSize: 13, color: '#E8733A', textAlign: 'center', paddingHorizontal: 32 },
  emptyText: { fontFamily: 'Courier New', fontSize: 11, color: C.dim, letterSpacing: 1 },
  retryBtn: { borderWidth: 1, borderColor: C.gold, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 3 },
  retryBtnText: { fontFamily: 'Courier New', fontSize: 11, color: C.gold, letterSpacing: 2 },

  // Event card
  eventCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border,
    borderRadius: 6, padding: 16, gap: 12,
  },
  eventCardLeft: { flex: 1, gap: 4 },
  eventCardRight: { paddingLeft: 8 },
  chevron: { fontSize: 24, color: C.dim, fontWeight: '300' },
  eventTagsRow: { flexDirection: 'row', gap: 6, marginBottom: 2 },
  promotionTag: {
    backgroundColor: C.goldDim, borderWidth: 1, borderColor: C.goldBorder,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2,
  },
  promotionTagText: { fontFamily: 'Courier New', fontSize: 8, color: C.gold, letterSpacing: 1 },
  recentTag: {
    borderWidth: 1, borderColor: '#E8733A33',
    backgroundColor: 'rgba(232,115,58,0.08)',
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2,
  },
  recentTagText: { fontFamily: 'Courier New', fontSize: 8, color: '#E8733A', letterSpacing: 1 },
  eventName: { fontSize: 16, fontWeight: '800', letterSpacing: 1, color: C.text },
  eventMeta: { fontFamily: 'Courier New', fontSize: 10, color: C.dim },
  fightCount: { fontFamily: 'Courier New', fontSize: 9, color: C.faint, marginTop: 2 },
});
