import { useEffect, useState } from 'react';
import { SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { createMobileApiClient } from './src/api/client';

const client = createMobileApiClient({ baseUrl: 'http://localhost:4000/api/v1' });

export default function App() {
  const [status, setStatus] = useState<string>('checking...');
  const [surahCount, setSurahCount] = useState<number>(0);

  useEffect(() => {
    void client
      .getHealth()
      .then((h) => setStatus(h.status))
      .catch(() => setStatus('unreachable'));

    void client
      .getSurahs()
      .then((s) => setSurahCount(s.surahs.length))
      .catch(() => undefined);
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.badge}>PHASE 7 · MOBILE FOUNDATION</Text>
        <Text style={styles.title}>AI Quran Reels Creator</Text>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Shared /api/v1 Status</Text>
          <Text style={styles.cardText}>API Health: {status}</Text>
          <Text style={styles.cardText}>Canonical Surahs Loaded: {surahCount}</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#020617' },
  content: { padding: 24, gap: 16 },
  badge: { color: '#34d399', fontSize: 12, fontWeight: '700', letterSpacing: 1 },
  title: { color: '#f8fafc', fontSize: 26, fontWeight: '700' },
  card: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    padding: 16,
    gap: 8,
  },
  cardTitle: { color: '#e2e8f0', fontSize: 16, fontWeight: '600' },
  cardText: { color: '#94a3b8', fontSize: 14 },
});
