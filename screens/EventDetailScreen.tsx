import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../lib/supabase';

// ─── Types ────────────────────────────────────────────────────────

interface Fight {
  id: string;
  fighter1: string;
  fighter2: string;
  winner: string;
  weight_class: string;
  ending_method: string;
  ending_round: number;
  ending_time: string;
  is_title_fight: boolean;
  is_main_event: boolean;
  bout_order: number;
  full_summary: string;
}

interface Event {
  id: string;
  name: string;
  date: string;
  promotion: string;
  location: string;
}

const SPOILER_LEVELS = [
  { key: 'winner' as const,  label: 'Winner', description: 'Who won' },
  { key: 'when' as const,    label: 'When',   description: 'Round & time' },
  { key: 'how' as const,     label: 'How',    description: 'Method of victory' },
  { key: 'full' as const,    label: 'Full',   description: 'Complete breakdown' },
];

type SpoilerKey = 'winner' | 'when' | 'how' | 'full';

// ─── Fight Card ───────────────────────────────────────────────────

function FightCard({ fight }: { fight: Fight }) {
  const [revealed, setRevealed] = useState<Record<SpoilerKey, boolean>>({
    winner: false, when: false, how: false, full: false,
  });
  const [verdict, setVerdict] = useState<'banger' | 'watchable' | 'stinker' | null>(null);

  const toggleReveal = (key: SpoilerKey) => {
    setRevealed(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const getSpoilerContent = (key: SpoilerKey): string => {
    switch (key) {
      case 'winner': return `${fight.winner} wins`;
      case 'when':   return `Round ${fight.ending_round} · ${fight.ending_time}`;
      case 'how':    return fight.ending_method;
      case 'full':   return fight.full_summary;
    }
  };

  return (
    <View style={styles.fightCard}>
      {/* Fight header */}
      <View style={styles.fightHeader}>
        <View style={styles.tagsRow}>
          {fight.is_title_fight && (
            <View style={styles.titleTag}>
              <Text style={styles.titleTagText}>TITLE</Text>
            </View>
          )}
          {fight.is_main_event && (
            <View style={styles.mainEventTag}>
              <Text style={styles.mainEventTagText}>MAIN EVENT</Text>
            </View>
          )}
          <View style={styles.weightTag}>
            <Text style={styles.weightTagText}>{fight.weight_class}</Text>
          </View>
        </View>
        <Text style={styles.matchup}>
          {fight.fighter1} vs {fight.fighter2}
        </Text>
      </View>

      {/* Spoiler reveal */}
      <View style={styles.revealSection}>
        <Text style={styles.sectionLabel}>REVEAL</Text>
        <View style={styles.revealButtons}>
          {SPOILER_LEVELS.map(level => {
            const isRevealed = revealed[level.key];
            return (
              <TouchableOpacity
                key={level.key}
                style={[styles.revealBtn, isRevealed && styles.revealBtnActive]}
                onPress={() => toggleReveal(level.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.revealBtnText, isRevealed && styles.revealBtnTextActive]}>
                  {isRevealed ? '▼' : '▶'} {level.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Revealed content — only show active ones */}
        {SPOILER_LEVELS.filter(l => revealed[l.key]).map(level => (
          <View key={level.key} style={styles.revealContent}>
            <Text style={styles.revealContentLabel}>{level.label.toUpperCase()}</Text>
            <Text style={styles.revealContentText}>{getSpoilerContent(level.key)}</Text>
          </View>
        ))}
      </View>

      {/* Verdict */}
      <View style={styles.verdictSection}>
        <Text style={styles.sectionLabel}>VERDICT</Text>
        <View style={styles.verdictRow}>
          {[
            { key: 'banger' as const,    emoji: '🔥', label: 'BANGER',    color: '#E8733A' },
            { key: 'watchable' as const, emoji: '👍', label: 'WATCHABLE', color: '#5B8A6E' },
            { key: 'stinker' as const,   emoji: '💤', label: 'STINKER',   color: '#555555' },
          ].map(v => (
            <TouchableOpacity
              key={v.key}
              style={[
                styles.verdictBtn,
                verdict === v.key && { borderColor: v.color, backgroundColor: `${v.color}22` },
              ]}
              onPress={() => setVerdict(verdict === v.key ? null : v.key)}
              activeOpacity={0.7}
            >
              <Text style={styles.verdictEmoji}>{v.emoji}</Text>
              <Text style={[styles.verdictLabel, verdict === v.key && { color: v.color }]}>
                {v.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────

export default function EventDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const event: Event = route.params?.event;

  const [fights, setFights] = useState<Fight[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFights = async () => {
    try {
      setError(null);
      const { data, error: err } = await supabase
        .from('fights')
        .select('*')
        .eq('event_id', event.id)
        .order('bout_order', { ascending: true });

      if (err) throw err;
      setFights(data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load fights');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFights();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchFights();
  };

  const formattedDate = new Date(event.date).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  });

  // Sort: main event first, then rest by bout_order
  const mainEvent = fights.find(f => f.is_main_event);
  const otherFights = fights.filter(f => !f.is_main_event);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>
      </View>

      {/* Event info */}
      <View style={styles.eventInfo}>
        <View style={styles.promotionTag}>
          <Text style={styles.promotionTagText}>{event.promotion}</Text>
        </View>
        <Text style={styles.eventName}>{event.name}</Text>
        <Text style={styles.eventMeta}>
          {formattedDate}{event.location ? ` · ${event.location}` : ''}
        </Text>
        {!loading && (
          <Text style={styles.fightCount}>{fights.length} fights on the card</Text>
        )}
      </View>

      {/* Fights */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color="#C8A96E" size="large" />
          <Text style={styles.loadingText}>Loading fights...</Text>
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchFights}>
            <Text style={styles.retryBtnText}>RETRY</Text>
          </TouchableOpacity>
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
          {/* Main event first */}
          {mainEvent && (
            <View>
              <Text style={styles.cardSectionLabel}>MAIN EVENT</Text>
              <FightCard fight={mainEvent} />
            </View>
          )}

          {/* Rest of card */}
          {otherFights.length > 0 && (
            <View>
              <Text style={styles.cardSectionLabel}>FULL CARD</Text>
              {otherFights.map(fight => (
                <FightCard key={fight.id} fight={fight} />
              ))}
            </View>
          )}

          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────

const C = {
  bg: '#07080A', surface: '#0D0F12', border: '#1E2025',
  gold: '#C8A96E', goldDim: 'rgba(200,169,110,0.1)',
  goldBorder: 'rgba(200,169,110,0.25)',
  text: '#E8E4DC', muted: '#888', dim: '#555', faint: '#333',
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    paddingHorizontal: 16, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center' },
  backBtnText: { fontSize: 18, color: C.gold, fontWeight: '600' },
  eventInfo: {
    paddingHorizontal: 16, paddingVertical: 16,
    borderBottomWidth: 1, borderBottomColor: C.border,
    gap: 4,
  },
  promotionTag: {
    backgroundColor: C.goldDim, borderWidth: 1, borderColor: C.goldBorder,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 2,
    alignSelf: 'flex-start', marginBottom: 4,
  },
  promotionTagText: { fontFamily: 'Courier New', fontSize: 9, color: C.gold, letterSpacing: 1 },
  eventName: { fontSize: 22, fontWeight: '900', letterSpacing: 1.5, color: C.text },
  eventMeta: { fontFamily: 'Courier New', fontSize: 10, color: C.dim, marginTop: 2 },
  fightCount: { fontFamily: 'Courier New', fontSize: 9, color: C.faint, marginTop: 4 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 8 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontFamily: 'Courier New', fontSize: 11, color: C.dim, letterSpacing: 1 },
  errorText: { fontSize: 13, color: '#E8733A', textAlign: 'center', paddingHorizontal: 32 },
  retryBtn: { borderWidth: 1, borderColor: C.gold, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 3 },
  retryBtnText: { fontFamily: 'Courier New', fontSize: 11, color: C.gold, letterSpacing: 2 },
  cardSectionLabel: {
    fontFamily: 'Courier New', fontSize: 9, color: C.faint,
    letterSpacing: 2, marginBottom: 8, marginTop: 8,
  },

  // Fight card
  fightCard: {
    backgroundColor: C.surface, borderWidth: 1,
    borderColor: C.border, borderRadius: 6,
    overflow: 'hidden', marginBottom: 8,
  },
  fightHeader: {
    padding: 14, borderBottomWidth: 1,
    borderBottomColor: C.border, gap: 6,
  },
  tagsRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  titleTag: {
    backgroundColor: 'rgba(200,169,110,0.15)', borderWidth: 1,
    borderColor: C.goldBorder, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2,
  },
  titleTagText: { fontFamily: 'Courier New', fontSize: 8, color: C.gold, letterSpacing: 1 },
  mainEventTag: {
    borderWidth: 1, borderColor: '#333',
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2,
  },
  mainEventTagText: { fontFamily: 'Courier New', fontSize: 8, color: C.muted, letterSpacing: 1 },
  weightTag: {
    borderWidth: 1, borderColor: '#222',
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2,
  },
  weightTagText: { fontFamily: 'Courier New', fontSize: 8, color: C.faint, letterSpacing: 0.5 },
  matchup: { fontSize: 16, fontWeight: '700', color: C.text, letterSpacing: 0.5 },

  // Reveal
  revealSection: {
    padding: 12, borderBottomWidth: 1,
    borderBottomColor: C.border, gap: 8,
  },
  sectionLabel: {
    fontFamily: 'Courier New', fontSize: 8, color: C.faint, letterSpacing: 2,
  },
  revealButtons: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  revealBtn: {
    paddingHorizontal: 10, paddingVertical: 5,
    borderWidth: 1, borderColor: C.border,
    borderRadius: 3, backgroundColor: '#111316',
  },
  revealBtnActive: { borderColor: C.gold, backgroundColor: C.goldDim },
  revealBtnText: { fontFamily: 'Courier New', fontSize: 10, color: C.dim, letterSpacing: 0.5 },
  revealBtnTextActive: { color: C.gold },
  revealContent: {
    paddingHorizontal: 12, paddingVertical: 8,
    backgroundColor: '#0A0C0E',
    borderLeftWidth: 2, borderLeftColor: C.gold, borderRadius: 2,
  },
  revealContentLabel: {
    fontFamily: 'Courier New', fontSize: 7,
    color: C.gold, letterSpacing: 2, marginBottom: 3,
  },
  revealContentText: { fontSize: 13, color: '#D4CFC6', lineHeight: 18 },

  // Verdict
  verdictSection: { padding: 12, gap: 8 },
  verdictRow: { flexDirection: 'row', gap: 8 },
  verdictBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 8,
    borderWidth: 1, borderColor: C.border, borderRadius: 3, gap: 3,
  },
  verdictEmoji: { fontSize: 16 },
  verdictLabel: { fontFamily: 'Courier New', fontSize: 8, color: C.dim, letterSpacing: 1 },
});
