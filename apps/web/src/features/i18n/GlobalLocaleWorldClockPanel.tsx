import { useEffect, useState } from 'react';
import {
  Clock,
  Globe,
  Languages,
  Moon,
  Plus,
  Send,
  Sun,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  buildMultiZoneSchedule,
  DEFAULT_PINNED_CITY_IDS,
  formatCityClock,
  getLanguageMeta,
  SUPPORTED_LANGUAGES,
  translateTextOffline,
  WORLD_CLOCK_CITIES,
  type RoomState,
} from '@elearningpad/shared';
import type { ElearningPadClient } from '@elearningpad/sdk';
import { speakText } from '../../lib/speech-engine';

interface GlobalLocaleWorldClockPanelProps {
  room: RoomState;
  client: ElearningPadClient;
  uiLang: string;
  speechRate: number;
  onChangeUiLang: (code: string) => void;
  onInsertToPad: (text: string) => void;
  onAnnounce: (msg: string) => void;
}

export function GlobalLocaleWorldClockPanel({
  room,
  client,
  uiLang,
  speechRate,
  onChangeUiLang,
  onInsertToPad,
  onAnnounce,
}: GlobalLocaleWorldClockPanelProps) {
  const [now, setNow] = useState(() => new Date());
  const [pinnedCityIds, setPinnedCityIds] = useState<string[]>([...DEFAULT_PINNED_CITY_IDS]);
  const [cityToAdd, setCityToAdd] = useState('sydney');
  const [schedHourUtc, setSchedHourUtc] = useState(14);

  // 30-Language Translator state
  const [targetLang, setTargetLang] = useState(uiLang === 'en' ? 'es' : uiLang);
  const [sourceText, setSourceText] = useState('');
  const [translatedOut, setTranslatedOut] = useState('');
  const [translateMode, setTranslateMode] = useState('');
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const uiMeta = getLanguageMeta(uiLang);
  const targetMeta = getLanguageMeta(targetLang);

  const pinnedClocks = pinnedCityIds
    .map((id) => WORLD_CLOCK_CITIES.find((c) => c.id === id))
    .filter((c): c is (typeof WORLD_CLOCK_CITIES)[number] => Boolean(c))
    .map((city) => formatCityClock(city, now, uiMeta.bcp47));

  const scheduleRows = buildMultiZoneSchedule(schedHourUtc, 0, pinnedCityIds, uiMeta.bcp47);

  const addCity = () => {
    if (!pinnedCityIds.includes(cityToAdd)) {
      setPinnedCityIds((prev) => [...prev, cityToAdd]);
    }
  };

  const removeCity = (id: string) => {
    if (pinnedCityIds.length <= 1) return;
    setPinnedCityIds((prev) => prev.filter((c) => c !== id));
  };

  const postScheduleToPad = () => {
    const line = `Global Session Time (${String(schedHourUtc).padStart(2, '0')}:00 UTC): ${scheduleRows
      .map((r) => `${r.city.city} ${r.localTime}`)
      .join(' | ')}`;
    onInsertToPad(line);
    onAnnounce('Posted multi-timezone schedule to Pad.');
  };

  const runTranslation = async (textOverride?: string) => {
    const input = (textOverride ?? sourceText).trim() || room.lines.slice(0, 4).map((l) => l.text).join(' • ');
    setTranslating(true);
    try {
      const res = await client.translate({ text: input, targetLang, sourceLang: 'en' });
      setTranslatedOut(res.translated);
      setTranslateMode(res.mode);
      onAnnounce(`Translated text into ${targetMeta.name}.`);
    } catch {
      const off = translateTextOffline(input, targetLang);
      setTranslatedOut(off.translated);
      setTranslateMode(off.mode);
    } finally {
      setTranslating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 1. Interface Localization (30 Languages + RTL) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <strong style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Globe size={15} aria-hidden="true" style={{ color: 'var(--accent)' }} />
          App Localization (30 Languages)
        </strong>
        <label htmlFor="ui-lang-select" className="visually-hidden">Choose interface language</label>
        <select
          id="ui-lang-select"
          className="select"
          value={uiLang}
          onChange={(e) => {
            onChangeUiLang(e.target.value);
            if (e.target.value !== 'en') setTargetLang(e.target.value);
          }}
        >
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.nativeName} — {lang.name} ({lang.dir.toUpperCase()})
            </option>
          ))}
        </select>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <span className="badge badge-accent">Locale: {uiMeta.bcp47}</span>
          <span className="badge">Direction: {uiMeta.dir.toUpperCase()}</span>
        </div>
      </div>

      {/* 2. Live World Clock & Cohort Timezone Overlap */}
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Clock size={15} aria-hidden="true" style={{ color: 'var(--accent)' }} />
            World Clock ({pinnedClocks.length} zones)
          </strong>
          <span className="badge mono">{now.toISOString().slice(11, 16)} UTC</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {pinnedClocks.map((c) => (
            <div
              key={c.id}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 6,
                padding: '6px 8px',
                borderRadius: 8,
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                  {c.flag} {c.city}{' '}
                  <span style={{ fontWeight: 500, color: 'var(--text-muted)', fontSize: '0.72rem' }}>
                    ({c.offsetLabel})
                  </span>
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{c.date}</div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="mono" style={{ fontWeight: 800, fontSize: '0.86rem' }}>{c.time}</span>
                {c.isDaytime ? (
                  <Sun size={13} aria-label="Daytime" style={{ color: '#eab308' }} />
                ) : (
                  <Moon size={13} aria-label="Nighttime" style={{ color: '#6366f1' }} />
                )}
                {pinnedClocks.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ minHeight: 22, padding: 2 }}
                    onClick={() => removeCity(c.id)}
                    aria-label={`Remove ${c.city} clock`}
                  >
                    <Trash2 size={11} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <label htmlFor="add-city-select" className="visually-hidden">Add city to world clock</label>
          <select id="add-city-select" className="select" value={cityToAdd} onChange={(e) => setCityToAdd(e.target.value)}>
            {WORLD_CLOCK_CITIES.map((c) => (
              <option key={c.id} value={c.id}>{c.flag} {c.city} ({c.country})</option>
            ))}
          </select>
          <button type="button" className="btn btn-sm" onClick={addCity} aria-label="Pin city">
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>

        <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-2)', fontSize: '0.76rem', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Session Overlap ({String(schedHourUtc).padStart(2, '0')}:00 UTC)</strong>
            <input
              aria-label="Session UTC hour"
              type="range"
              min={0}
              max={23}
              value={schedHourUtc}
              onChange={(e) => setSchedHourUtc(Number(e.target.value))}
              style={{ width: 90 }}
            />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {scheduleRows.map((r) => (
              <span key={r.city.id} className={`badge ${r.isBusinessHour ? 'badge-green' : ''}`} style={{ fontSize: '0.68rem' }}>
                {r.city.city}: {r.localTime.split(' ')[0]}
              </span>
            ))}
          </div>
          <button type="button" className="btn btn-sm" onClick={postScheduleToPad}>
            Post Schedule to Pad
          </button>
        </div>
      </div>

      {/* 3. 30-Language Live Translator + Native Accent TTS */}
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <strong style={{ fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Languages size={15} aria-hidden="true" style={{ color: 'var(--accent)' }} />
          30-Language Live Translator
        </strong>

        <label htmlFor="target-lang-select" className="visually-hidden">Target translation language</label>
        <select id="target-lang-select" className="select" value={targetLang} onChange={(e) => setTargetLang(e.target.value)}>
          {SUPPORTED_LANGUAGES.map((lang) => (
            <option key={lang.code} value={lang.code}>
              Translate to: {lang.nativeName} ({lang.name})
            </option>
          ))}
        </select>

        <label htmlFor="translate-input" className="visually-hidden">Text to translate</label>
        <textarea
          id="translate-input"
          className="textarea"
          style={{ minHeight: 62 }}
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          placeholder="Type notes to translate (or leave empty to translate the Pad)..."
        />

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary btn-sm" disabled={translating} onClick={() => void runTranslation()}>
            <Send size={13} aria-hidden="true" /> {translating ? 'Translating…' : 'Translate Text'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={translating}
            onClick={() => void runTranslation(room.lines.slice(0, 5).map((l) => l.text).join('\n'))}
          >
            Translate Pad
          </button>
        </div>

        {translatedOut && (
          <div
            dir={targetMeta.dir}
            style={{
              padding: 10,
              borderRadius: 8,
              background: 'var(--surface-2)',
              border: '1px solid var(--border)',
              fontSize: '0.82rem',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="badge badge-accent">{targetMeta.nativeName} ({translateMode})</span>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ minHeight: 24, padding: '2px 6px' }}
                onClick={() => speakText(translatedOut, { rate: speechRate, lang: targetMeta.bcp47 })}
                aria-label={`Speak translation in ${targetMeta.name}`}
              >
                <Volume2 size={13} aria-hidden="true" /> Speak
              </button>
            </div>
            <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{translatedOut}</p>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onInsertToPad(`[${targetMeta.nativeName}] ${translatedOut}`)}
            >
              Insert Translation into Pad
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
