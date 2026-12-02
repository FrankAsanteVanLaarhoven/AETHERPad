import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  createRoomFromTemplate,
  DEFAULT_PINNED_CITY_IDS,
  formatCityClock,
  getLanguageMeta,
  runLocalAssistant,
  SUPPORTED_LANGUAGES,
  t,
  translateTextOffline,
  WORLD_CLOCK_CITIES,
  type RoomState,
  type StickyStatus,
} from '@elearningpad/shared';
import { createElearningPadClient } from '@elearningpad/sdk';

type MobileTab = 'pad' | 'tutor' | 'flashcards' | 'global' | 'rooms';

export default function App() {
  const [serverUrl, setServerUrl] = useState('http://127.0.0.1:4100');
  const [roomSlug, setRoomSlug] = useState('cohort-lab-01');
  const [joinCode, setJoinCode] = useState('');
  const [displayName, setDisplayName] = useState('Mobile Learner');
  const [tab, setTab] = useState<MobileTab>('pad');
  const [uiLang, setUiLang] = useState('en');
  const [targetLang, setTargetLang] = useState('es');
  const [translateInput, setTranslateInput] = useState('');
  const [translatedOutput, setTranslatedOutput] = useState('');
  const [now, setNow] = useState(() => new Date());

  const [room, setRoom] = useState<RoomState>(() =>
    createRoomFromTemplate('cohort-lab-01', 'workshop-studio')
  );
  const [syncStatus, setSyncStatus] = useState<'offline' | 'connected'>('offline');
  const [quickNote, setQuickNote] = useState('');
  const [mySticky, setMySticky] = useState<StickyStatus>('green');
  const [flippedId, setFlippedId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('Native localized companion ready');

  const client = useMemo(() => createElearningPadClient({ serverUrl }), [serverUrl]);
  const langMeta = getLanguageMeta(uiLang);
  const isRTL = langMeta.dir === 'rtl';

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    const unsubRoom = client.on('room:state', (next) => {
      if (active) setRoom(next);
    });
    const unsubConn = client.on('connection:change', ({ status }) => {
      if (active) setSyncStatus(status === 'connected' ? 'connected' : 'offline');
    });

    client
      .getRoom(roomSlug)
      .then((fetched) => {
        if (active) {
          setRoom(fetched);
          setStatusMessage(`Synced with ${roomSlug}`);
        }
      })
      .catch(() => {
        if (active) setStatusMessage('Offline native mode with local room snapshot');
      });

    client.connectRoom(roomSlug, {
      id: 'mobile-user',
      name: displayName,
      role: 'collaborator',
      color: '#059669',
      sticky: mySticky,
    });

    return () => {
      active = false;
      unsubRoom();
      unsubConn();
      client.disconnect();
    };
  }, [client, roomSlug]);

  const handleJoinByCode = async () => {
    if (!joinCode.trim()) return;
    try {
      const invite = await client.resolveJoinCode(joinCode.trim());
      setRoomSlug(invite.roomSlug);
      setTab('pad');
      setStatusMessage(`Joined ${invite.roomSlug} as ${invite.role}`);
    } catch {
      setRoomSlug(joinCode.trim());
      setTab('pad');
      setStatusMessage(`Opened workspace ${joinCode.trim()}`);
    }
  };

  const appendQuickNote = (overrideText?: string) => {
    const text = (overrideText ?? quickNote).trim();
    if (!text) return;
    const next: RoomState = {
      ...room,
      lines: [
        ...room.lines,
        {
          id: `l-mob-${Date.now()}`,
          lineNumber: room.lines.length + 1,
          text,
          kind: 'bullet',
          authorId: 'mobile-user',
          authorName: displayName,
          authorColor: '#059669',
          updatedAt: new Date().toISOString(),
        },
      ],
    };
    setRoom(next);
    client.pushRoomState(next);
    if (!overrideText) setQuickNote('');
    setStatusMessage('Shared note to room pad');
  };

  const updateSticky = (sticky: StickyStatus) => {
    setMySticky(sticky);
    client
      .updateStickyStatus(roomSlug, {
        id: 'mobile-user',
        name: displayName,
        color: '#059669',
        role: 'collaborator',
        sticky,
      })
      .then((updated) => setRoom(updated))
      .catch(() => undefined);
    setStatusMessage(`Pacing flag set to ${sticky.toUpperCase()}`);
  };

  const runMobileTranslation = async () => {
    const source = translateInput.trim() || room.lines.slice(0, 3).map((l) => l.text).join(' • ');
    try {
      const res = await client.translate({ text: source, targetLang, sourceLang: 'en' });
      setTranslatedOutput(res.translated);
    } catch {
      setTranslatedOutput(translateTextOffline(source, targetLang).translated);
    }
  };

  const generateFlashcardsOffline = () => {
    const res = runLocalAssistant({
      provider: 'local',
      action: 'pad-to-flashcards',
      prompt: 'Generate mobile flashcards',
      context: { padLines: room.lines.map((l) => l.text) },
    });
    const act = res.suggestedActions?.[0];
    if (act && Array.isArray(act.payload)) {
      setRoom((prev) => ({
        ...prev,
        flashcards: [...(act.payload as RoomState['flashcards']), ...prev.flashcards],
      }));
      setStatusMessage(res.summary);
    }
  };

  const pinnedClocks = DEFAULT_PINNED_CITY_IDS.map((id) => WORLD_CLOCK_CITIES.find((c) => c.id === id))
    .filter((c): c is (typeof WORLD_CLOCK_CITIES)[number] => Boolean(c))
    .map((city) => formatCityClock(city, now, langMeta.bcp47));

  return (
    <SafeAreaView style={[styles.root, isRTL && { direction: 'rtl' }]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>AETHERPad Native ({langMeta.nativeName})</Text>
          <Text style={styles.sub} numberOfLines={1}>{room.title}</Text>
        </View>
        <View style={[styles.pill, syncStatus === 'connected' ? styles.pillGreen : styles.pillAmber]}>
          <Text style={styles.pillText}>
            {syncStatus === 'connected' ? t(uiLang, 'liveSync') : t(uiLang, 'offlineMode')}
          </Text>
        </View>
      </View>

      <Text style={styles.statusBanner}>{statusMessage}</Text>

      <ScrollView contentContainerStyle={styles.body}>
        {tab === 'rooms' && (
          <View style={styles.card}>
            <Text style={styles.heading}>Connect &amp; Join Session</Text>
            <Text style={styles.label}>Sync Server URL</Text>
            <TextInput style={styles.input} value={serverUrl} onChangeText={setServerUrl} autoCapitalize="none" />
            <Text style={styles.label}>Your Name</Text>
            <TextInput style={styles.input} value={displayName} onChangeText={setDisplayName} />
            <Text style={styles.label}>Join Code (COHORT-01 / REVIEW-01) or Room Slug</Text>
            <TextInput
              style={styles.input}
              value={joinCode}
              onChangeText={setJoinCode}
              placeholder="COHORT-01"
              placeholderTextColor="#94a3b8"
              autoCapitalize="characters"
            />
            <Pressable style={styles.primaryBtn} onPress={handleJoinByCode}>
              <Text style={styles.primaryBtnText}>{t(uiLang, 'join')}</Text>
            </Pressable>
          </View>
        )}

        {tab === 'pad' && (
          <View style={styles.stack}>
            <View style={styles.card}>
              <Text style={styles.heading}>On-the-Go Quick Capture</Text>
              <TextInput
                style={styles.input}
                value={quickNote}
                onChangeText={setQuickNote}
                placeholder="Share a live takeaway, link, or question..."
                placeholderTextColor="#94a3b8"
              />
              <Pressable style={styles.primaryBtn} onPress={() => appendQuickNote()}>
                <Text style={styles.primaryBtnText}>Post Line to {t(uiLang, 'pad')}</Text>
              </Pressable>
            </View>

            <View style={styles.card}>
              <Text style={styles.heading}>{t(uiLang, 'pad')} ({room.lines.length})</Text>
              {room.lines.map((line) => (
                <View key={line.id} style={[styles.padRow, { borderLeftColor: line.authorColor }]}>
                  <Text style={styles.lineMeta}>#L{line.lineNumber} • {line.authorName}</Text>
                  <Text style={styles.lineText}>{line.text}</Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {tab === 'tutor' && (
          <View style={styles.stack}>
            <View style={styles.card}>
              <Text style={styles.heading}>{t(uiLang, 'pacing')}</Text>
              <View style={styles.row}>
                <Pressable style={[styles.stickyBtn, { backgroundColor: '#15803d' }]} onPress={() => updateSticky('green')}>
                  <Text style={styles.stickyBtnText}>{t(uiLang, 'green')}</Text>
                </Pressable>
                <Pressable style={[styles.stickyBtn, { backgroundColor: '#ca8a04' }]} onPress={() => updateSticky('yellow')}>
                  <Text style={styles.stickyBtnText}>{t(uiLang, 'yellow')}</Text>
                </Pressable>
                <Pressable style={[styles.stickyBtn, { backgroundColor: '#b91c1c' }]} onPress={() => updateSticky('red')}>
                  <Text style={styles.stickyBtnText}>{t(uiLang, 'red')}</Text>
                </Pressable>
              </View>
            </View>

            {room.polls.map((poll) => (
              <View key={poll.id} style={styles.card}>
                <Text style={styles.heading}>{poll.question}</Text>
                {poll.options.map((opt) => (
                  <View key={opt.id} style={styles.pollRow}>
                    <Text style={styles.lineText}>{opt.label}</Text>
                    <Text style={styles.lineMeta}>{opt.voterIds.length} vote(s)</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}

        {tab === 'flashcards' && (
          <View style={styles.stack}>
            <Pressable style={styles.primaryBtn} onPress={generateFlashcardsOffline}>
              <Text style={styles.primaryBtnText}>Generate Offline Flashcards from Pad</Text>
            </Pressable>
            {room.flashcards.map((card) => {
              const flipped = flippedId === card.id;
              return (
                <Pressable key={card.id} style={[styles.card, flipped && styles.cardFlipped]} onPress={() => setFlippedId(flipped ? null : card.id)}>
                  <Text style={styles.lineMeta}>{flipped ? 'ANSWER' : 'QUESTION'} • {card.tag}</Text>
                  <Text style={styles.cardMainText}>{flipped ? card.back : card.front}</Text>
                  <Text style={styles.tapHint}>Tap to flip</Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {tab === 'global' && (
          <View style={styles.stack}>
            {/* Native 30-Language Localization Picker */}
            <View style={styles.card}>
              <Text style={styles.heading}>App Language (30 Languages • RTL Ready)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.langRow}>
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <Pressable
                    key={lang.code}
                    style={[styles.langChip, uiLang === lang.code && styles.langChipActive]}
                    onPress={() => {
                      setUiLang(lang.code);
                      if (lang.code !== 'en') setTargetLang(lang.code);
                    }}
                  >
                    <Text style={styles.langChipText}>{lang.nativeName}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Live Native World Clock */}
            <View style={styles.card}>
              <Text style={styles.heading}>{t(uiLang, 'worldClock')}</Text>
              {pinnedClocks.map((c) => (
                <View key={c.id} style={styles.clockRow}>
                  <View>
                    <Text style={styles.lineText}>{c.flag} {c.city}</Text>
                    <Text style={styles.lineMeta}>{c.date} • {c.offsetLabel}</Text>
                  </View>
                  <Text style={styles.clockTime}>{c.time}</Text>
                </View>
              ))}
            </View>

            {/* 30-Language Native Translator */}
            <View style={styles.card}>
              <Text style={styles.heading}>{t(uiLang, 'translate')} ({getLanguageMeta(targetLang).nativeName})</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.langRow}>
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <Pressable
                    key={lang.code}
                    style={[styles.langChip, targetLang === lang.code && styles.langChipActive]}
                    onPress={() => setTargetLang(lang.code)}
                  >
                    <Text style={styles.langChipText}>{lang.code.toUpperCase()} • {lang.nativeName}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <TextInput
                style={styles.input}
                value={translateInput}
                onChangeText={setTranslateInput}
                placeholder="Enter text or leave blank to translate Pad..."
                placeholderTextColor="#94a3b8"
              />
              <Pressable style={styles.primaryBtn} onPress={runMobileTranslation}>
                <Text style={styles.primaryBtnText}>{t(uiLang, 'translate')}</Text>
              </Pressable>
              {translatedOutput ? (
                <View style={styles.padRow}>
                  <Text style={styles.lineText}>{translatedOutput}</Text>
                  <Pressable style={[styles.primaryBtn, { marginTop: 8 }]} onPress={() => appendQuickNote(translatedOutput)}>
                    <Text style={styles.primaryBtnText}>Send Translation to Pad</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </View>
        )}
      </ScrollView>

      <View style={styles.tabBar}>
        {(
          [
            ['pad', t(uiLang, 'pad')],
            ['tutor', 'Tutor'],
            ['flashcards', t(uiLang, 'study')],
            ['global', t(uiLang, 'global')],
            ['rooms', t(uiLang, 'join')],
          ] as Array<[MobileTab, string]>
        ).map(([id, label]) => (
          <Pressable key={id} style={[styles.tabItem, tab === id && styles.tabItemActive]} onPress={() => setTab(id)}>
            <Text style={[styles.tabText, tab === id && styles.tabTextActive]} numberOfLines={1}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1120' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#111827', borderBottomWidth: 1, borderBottomColor: '#243247', gap: 10 },
  brand: { color: '#f8fafc', fontSize: 16, fontWeight: '800' },
  sub: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  pillGreen: { backgroundColor: '#14532d' },
  pillAmber: { backgroundColor: '#422006' },
  pillText: { color: '#f8fafc', fontSize: 11, fontWeight: '700' },
  statusBanner: { backgroundColor: '#1e1b4b', color: '#c7d2fe', fontSize: 12, paddingHorizontal: 16, paddingVertical: 6 },
  body: { padding: 16, gap: 14 },
  stack: { gap: 12 },
  card: { backgroundColor: '#111827', borderColor: '#243247', borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  cardFlipped: { backgroundColor: '#1e1b4b', borderColor: '#6366f1' },
  heading: { color: '#f8fafc', fontSize: 15, fontWeight: '700' },
  label: { color: '#94a3b8', fontSize: 12, fontWeight: '600', marginTop: 4 },
  input: { backgroundColor: '#0f172a', borderColor: '#334155', borderWidth: 1, borderRadius: 10, color: '#f8fafc', paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  primaryBtn: { backgroundColor: '#4f46e5', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  primaryBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 14 },
  padRow: { borderLeftWidth: 4, borderLeftColor: '#6366f1', paddingLeft: 10, paddingVertical: 6, backgroundColor: '#1e293b', borderRadius: 8 },
  lineMeta: { color: '#94a3b8', fontSize: 11, fontWeight: '700', marginBottom: 2 },
  lineText: { color: '#f1f5f9', fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 8 },
  stickyBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  stickyBtnText: { color: '#ffffff', fontWeight: '800' },
  pollRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  cardMainText: { color: '#f8fafc', fontSize: 15, fontWeight: '600', lineHeight: 22 },
  tapHint: { color: '#818cf8', fontSize: 12 },
  langRow: { flexDirection: 'row', gap: 6, paddingVertical: 4 },
  langChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155' },
  langChipActive: { backgroundColor: '#4f46e5', borderColor: '#818cf8' },
  langChipText: { color: '#f8fafc', fontSize: 12, fontWeight: '700' },
  clockRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#1e293b' },
  clockTime: { color: '#38bdf8', fontSize: 16, fontWeight: '800' },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#243247', backgroundColor: '#111827' },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 2 },
  tabItemActive: { borderTopWidth: 3, borderTopColor: '#6366f1' },
  tabText: { color: '#94a3b8', fontWeight: '700', fontSize: 12 },
  tabTextActive: { color: '#f8fafc' },
});
