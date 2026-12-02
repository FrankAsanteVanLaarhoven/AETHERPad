import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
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
  generateAvatarDataUri,
  getLanguageMeta,
  ROLE_PERMISSIONS,
  runLocalAssistant,
  SUPPORTED_LANGUAGES,
  t,
  translateTextOffline,
  WORLD_CLOCK_CITIES,
  type AuthUser,
  type RoomState,
  type StickyStatus,
} from '@elearningpad/shared';
import { createElearningPadClient } from '@elearningpad/sdk';

type MobileTab = 'pad' | 'tutor' | 'flashcards' | 'global' | 'rooms';
type MobileAuthMode = 'signin' | 'signup' | 'guest';

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const splashOpacity = useRef(new Animated.Value(0)).current;

  const [serverUrl, setServerUrl] = useState('http://127.0.0.1:4100');
  const [authMode, setAuthMode] = useState<MobileAuthMode>('signin');
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | undefined>(undefined);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [guestJoinCode, setGuestJoinCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [roomSlug, setRoomSlug] = useState('cohort-lab-01');
  const [joinCode, setJoinCode] = useState('');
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

  const client = useMemo(
    () => createElearningPadClient({ serverUrl, token: authToken }),
    [serverUrl, authToken]
  );
  const langMeta = getLanguageMeta(uiLang);
  const isRTL = langMeta.dir === 'rtl';
  const displayName = authUser?.name ?? 'Mobile Learner';

  // Branded splash intro timer
  useEffect(() => {
    Animated.timing(splashOpacity, {
      toValue: 1,
      duration: 420,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 1500);
    return () => clearTimeout(timer);
  }, [splashOpacity]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!authUser) return;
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
      id: authUser.id,
      name: authUser.name,
      role: authUser.role,
      color: authUser.color,
      avatarUrl: authUser.avatarUrl,
      sticky: mySticky,
    });

    return () => {
      active = false;
      unsubRoom();
      unsubConn();
      client.disconnect();
    };
  }, [authUser, client, roomSlug]);

  const handleMobileSignIn = async (overrideEmail?: string, overridePassword?: string) => {
    setAuthError('');
    const targetEmail = (overrideEmail ?? email).trim();
    const targetPassword = overridePassword ?? password;
    if (!targetEmail || !targetPassword) {
      setAuthError('Enter your email address and password to sign in.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await client.login({
        email: targetEmail,
        password: targetPassword,
        rememberMe: true,
      });
      setAuthToken(res.token);
      setAuthUser(res.user);
      setStatusMessage(`Signed in as ${res.user.name}`);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Could not reach AETHERPad sync server. Try Guest Pass for offline access.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleMobileSignUp = async () => {
    setAuthError('');
    if (fullName.trim().length < 2 || !email.trim() || password.length < 8) {
      setAuthError('Enter your full name, a valid email, and a strong 8+ character password.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await client.register({
        name: fullName.trim(),
        email: email.trim(),
        password,
        role: 'collaborator',
      });
      setAuthToken(res.token);
      setAuthUser(res.user);
      setStatusMessage(`Welcome to AETHERPad, ${res.user.name}`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Account creation failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleMobileGuest = async () => {
    setAuthError('');
    const cleanName = fullName.trim() || 'Mobile Learner';
    setAuthBusy(true);
    try {
      const res = await client.guestLogin({
        name: cleanName,
        joinCode: guestJoinCode.trim() || undefined,
      });
      setAuthToken(res.token);
      setAuthUser(res.user);
      if (res.roomSlug) {
        setRoomSlug(res.roomSlug);
      }
      setStatusMessage(`Joined as guest ${res.user.name}`);
    } catch {
      // Offline guest fallback for airplane / local classroom mode
      const offlineId = `mobile-guest-${Date.now()}`;
      setAuthUser({
        id: offlineId,
        name: cleanName,
        email: `${offlineId}@offline.aetherpad.local`,
        role: 'collaborator',
        color: '#059669',
        avatarUrl: generateAvatarDataUri(cleanName, '#059669', 2),
        isGuest: true,
        createdAt: new Date().toISOString(),
      });
      setStatusMessage(`Offline guest session ready for ${cleanName}`);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleMobileLogout = async () => {
    try {
      await client.logout();
    } catch {
      // Ignore network errors on sign out
    }
    client.disconnect();
    setAuthToken(undefined);
    setAuthUser(null);
    setAuthError('');
  };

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
          authorId: authUser?.id ?? 'mobile-user',
          authorName: displayName,
          authorColor: authUser?.color ?? '#059669',
          authorAvatarUrl: authUser?.avatarUrl,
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
        id: authUser?.id ?? 'mobile-user',
        name: displayName,
        color: authUser?.color ?? '#059669',
        role: authUser?.role ?? 'collaborator',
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

  if (showSplash) {
    return (
      <SafeAreaView style={styles.splashRoot}>
        <StatusBar style="light" />
        <Animated.View style={[styles.splashCard, { opacity: splashOpacity }]}>
          <View style={styles.splashLogoBox}>
            <View style={[styles.splashBar, { width: 26, backgroundColor: '#fef08a' }]} />
            <View style={[styles.splashBar, { width: 42, backgroundColor: '#ffffff' }]} />
            <View style={[styles.splashBar, { width: 32, backgroundColor: '#a7f3d0' }]} />
          </View>
          <Text style={styles.splashWordmark}>AETHERPad</Text>
          <Text style={styles.splashSubtitle}>
            Collaborative Pad • Blackboard • Code Lab • 30-Language Studio
          </Text>
          <ActivityIndicator size="small" color="#818cf8" style={{ marginTop: 12 }} />
          <Text style={styles.splashStatus}>Preparing native companion…</Text>
          <Pressable style={styles.ghostBtn} onPress={() => setShowSplash(false)}>
            <Text style={styles.ghostBtnText}>Skip intro</Text>
          </Pressable>
        </Animated.View>
      </SafeAreaView>
    );
  }

  if (!authUser) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={styles.authScroll}>
          <View style={styles.authHeader}>
            <Text style={styles.splashWordmark}>AETHERPad</Text>
            <Text style={styles.splashSubtitle}>Sign in to sync rooms, roles, and notes</Text>
          </View>

          <View style={styles.authModeRow}>
            {(
              [
                ['signin', 'Sign in'],
                ['signup', 'Create account'],
                ['guest', 'Guest pass'],
              ] as Array<[MobileAuthMode, string]>
            ).map(([id, label]) => (
              <Pressable
                key={id}
                style={[styles.authModeTab, authMode === id && styles.authModeTabActive]}
                onPress={() => {
                  setAuthMode(id);
                  setAuthError('');
                }}
              >
                <Text style={[styles.authModeText, authMode === id && styles.authModeTextActive]}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.card}>
            {authError ? <Text style={styles.errorBanner}>{authError}</Text> : null}

            {(authMode === 'signup' || authMode === 'guest') && (
              <>
                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Alex Rivera"
                  placeholderTextColor="#94a3b8"
                  textContentType="name"
                />
              </>
            )}

            {authMode !== 'guest' ? (
              <>
                <Text style={styles.label}>Email Address</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="elena.vance@aetherpad.org"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  textContentType="username"
                />

                <Text style={styles.label}>Password</Text>
                <View style={styles.passwordRow}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Enter password"
                    placeholderTextColor="#94a3b8"
                    secureTextEntry={!showPassword}
                    textContentType={authMode === 'signup' ? 'newPassword' : 'password'}
                  />
                  <Pressable style={styles.togglePwBtn} onPress={() => setShowPassword((v) => !v)}>
                    <Text style={styles.togglePwText}>{showPassword ? 'Hide' : 'Show'}</Text>
                  </Pressable>
                </View>

                <Pressable
                  style={styles.primaryBtn}
                  disabled={authBusy}
                  onPress={() => (authMode === 'signin' ? void handleMobileSignIn() : void handleMobileSignUp())}
                >
                  <Text style={styles.primaryBtnText}>
                    {authBusy
                      ? 'Please wait…'
                      : authMode === 'signin'
                        ? 'Sign in'
                        : 'Create account'}
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.label}>Join Code (optional — e.g. COHORT-01)</Text>
                <TextInput
                  style={styles.input}
                  value={guestJoinCode}
                  onChangeText={setGuestJoinCode}
                  placeholder="COHORT-01"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="characters"
                />
                <Pressable style={styles.primaryBtn} disabled={authBusy} onPress={() => void handleMobileGuest()}>
                  <Text style={styles.primaryBtnText}>
                    {authBusy ? 'Joining…' : 'Continue as guest'}
                  </Text>
                </Pressable>
              </>
            )}

            {authMode === 'signin' && (
              <View style={styles.demoBlock}>
                <Text style={styles.label}>Quick Studio Demo Accounts</Text>
                <Pressable
                  style={styles.secondaryBtn}
                  disabled={authBusy}
                  onPress={() => void handleMobileSignIn('elena.vance@aetherpad.org', 'AetherHost!2026')}
                >
                  <Text style={styles.secondaryBtnText}>Dr. Elena Vance • Host / Instructor</Text>
                </Pressable>
                <Pressable
                  style={styles.secondaryBtn}
                  disabled={authBusy}
                  onPress={() => void handleMobileSignIn('alex.rivera@aetherpad.org', 'AetherLearn!2026')}
                >
                  <Text style={styles.secondaryBtnText}>Alex Rivera • Learner / Collaborator</Text>
                </Pressable>
              </View>
            )}

            <Text style={styles.label}>Sync Server URL</Text>
            <TextInput
              style={styles.input}
              value={serverUrl}
              onChangeText={setServerUrl}
              autoCapitalize="none"
            />
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const pinnedClocks = DEFAULT_PINNED_CITY_IDS.map((id) => WORLD_CLOCK_CITIES.find((c) => c.id === id))
    .filter((c): c is (typeof WORLD_CLOCK_CITIES)[number] => Boolean(c))
    .map((city) => formatCityClock(city, now, langMeta.bcp47));

  return (
    <SafeAreaView style={[styles.root, isRTL && { direction: 'rtl' }]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>AETHERPad ({langMeta.nativeName})</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {authUser.name} • {ROLE_PERMISSIONS[authUser.role].label}
          </Text>
        </View>
        <View style={[styles.pill, syncStatus === 'connected' ? styles.pillGreen : styles.pillAmber]}>
          <Text style={styles.pillText}>
            {syncStatus === 'connected' ? t(uiLang, 'liveSync') : t(uiLang, 'offlineMode')}
          </Text>
        </View>
        <Pressable style={styles.signOutPill} onPress={() => void handleMobileLogout()}>
          <Text style={styles.pillText}>Sign out</Text>
        </Pressable>
      </View>

      <Text style={styles.statusBanner}>{statusMessage}</Text>

      <ScrollView contentContainerStyle={styles.body}>
        {tab === 'rooms' && (
          <View style={styles.card}>
            <Text style={styles.heading}>Connect &amp; Join Session</Text>
            <Text style={styles.label}>Signed in as {authUser.email}</Text>
            <Text style={styles.label}>Sync Server URL</Text>
            <TextInput style={styles.input} value={serverUrl} onChangeText={setServerUrl} autoCapitalize="none" />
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
            <Pressable style={styles.secondaryBtn} onPress={() => void handleMobileLogout()}>
              <Text style={styles.secondaryBtnText}>Sign out &amp; switch account</Text>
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
  splashRoot: { flex: 1, backgroundColor: '#0b1120', justifyContent: 'center', alignItems: 'center', padding: 24 },
  splashCard: { width: '100%', maxWidth: 380, backgroundColor: '#111827', borderColor: '#334155', borderWidth: 1, borderRadius: 22, padding: 28, alignItems: 'center', gap: 8 },
  splashLogoBox: { width: 76, height: 76, borderRadius: 18, backgroundColor: '#4f46e5', justifyContent: 'center', paddingHorizontal: 14, gap: 7, marginBottom: 8 },
  splashBar: { height: 6, borderRadius: 99 },
  splashWordmark: { color: '#f8fafc', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  splashSubtitle: { color: '#94a3b8', fontSize: 13, textAlign: 'center', lineHeight: 19 },
  splashStatus: { color: '#cbd5e1', fontSize: 12, fontWeight: '600' },
  ghostBtn: { marginTop: 8, paddingHorizontal: 14, paddingVertical: 8 },
  ghostBtnText: { color: '#818cf8', fontSize: 13, fontWeight: '700' },
  authScroll: { padding: 20, gap: 14 },
  authHeader: { alignItems: 'center', gap: 4, paddingVertical: 8 },
  authModeRow: { flexDirection: 'row', backgroundColor: '#1e293b', borderRadius: 12, padding: 4, gap: 4 },
  authModeTab: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  authModeTabActive: { backgroundColor: '#4f46e5' },
  authModeText: { color: '#94a3b8', fontSize: 13, fontWeight: '700' },
  authModeTextActive: { color: '#ffffff' },
  errorBanner: { backgroundColor: '#450a0a', color: '#fecaca', padding: 10, borderRadius: 8, fontSize: 13, fontWeight: '600' },
  passwordRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  togglePwBtn: { backgroundColor: '#1e293b', borderColor: '#334155', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 },
  togglePwText: { color: '#cbd5e1', fontSize: 12, fontWeight: '700' },
  demoBlock: { marginTop: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#243247', gap: 8 },
  secondaryBtn: { backgroundColor: '#1e293b', borderColor: '#334155', borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center' },
  secondaryBtnText: { color: '#e2e8f0', fontSize: 13, fontWeight: '700' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#111827', borderBottomWidth: 1, borderBottomColor: '#243247', gap: 8 },
  brand: { color: '#f8fafc', fontSize: 16, fontWeight: '800' },
  sub: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99 },
  pillGreen: { backgroundColor: '#14532d' },
  pillAmber: { backgroundColor: '#422006' },
  signOutPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99, backgroundColor: '#1e293b', borderWidth: 1, borderColor: '#334155' },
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
