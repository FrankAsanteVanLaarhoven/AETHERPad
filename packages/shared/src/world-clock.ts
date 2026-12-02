export interface WorldCity {
  id: string;
  city: string;
  country: string;
  timeZone: string;
  flag: string;
}

export const WORLD_CLOCK_CITIES: readonly WorldCity[] = [
  { id: 'utc', city: 'UTC', country: 'Universal Time', timeZone: 'UTC', flag: '🌐' },
  { id: 'london', city: 'London', country: 'United Kingdom', timeZone: 'Europe/London', flag: '🇬🇧' },
  { id: 'accra', city: 'Accra', country: 'Ghana', timeZone: 'Africa/Accra', flag: '🇬🇭' },
  { id: 'lagos', city: 'Lagos', country: 'Nigeria', timeZone: 'Africa/Lagos', flag: '🇳🇬' },
  { id: 'nairobi', city: 'Nairobi', country: 'Kenya', timeZone: 'Africa/Nairobi', flag: '🇰🇪' },
  { id: 'cairo', city: 'Cairo', country: 'Egypt', timeZone: 'Africa/Cairo', flag: '🇪🇬' },
  { id: 'new-york', city: 'New York', country: 'United States', timeZone: 'America/New_York', flag: '🇺🇸' },
  { id: 'san-francisco', city: 'San Francisco', country: 'United States', timeZone: 'America/Los_Angeles', flag: '🇺🇸' },
  { id: 'toronto', city: 'Toronto', country: 'Canada', timeZone: 'America/Toronto', flag: '🇨🇦' },
  { id: 'sao-paulo', city: 'São Paulo', country: 'Brazil', timeZone: 'America/Sao_Paulo', flag: '🇧🇷' },
  { id: 'berlin', city: 'Berlin', country: 'Germany', timeZone: 'Europe/Berlin', flag: '🇩🇪' },
  { id: 'paris', city: 'Paris', country: 'France', timeZone: 'Europe/Paris', flag: '🇫🇷' },
  { id: 'dubai', city: 'Dubai', country: 'UAE', timeZone: 'Asia/Dubai', flag: '🇦🇪' },
  { id: 'mumbai', city: 'Mumbai', country: 'India', timeZone: 'Asia/Kolkata', flag: '🇮🇳' },
  { id: 'singapore', city: 'Singapore', country: 'Singapore', timeZone: 'Asia/Singapore', flag: '🇸🇬' },
  { id: 'tokyo', city: 'Tokyo', country: 'Japan', timeZone: 'Asia/Tokyo', flag: '🇯🇵' },
  { id: 'seoul', city: 'Seoul', country: 'South Korea', timeZone: 'Asia/Seoul', flag: '🇰🇷' },
  { id: 'sydney', city: 'Sydney', country: 'Australia', timeZone: 'Australia/Sydney', flag: '🇦🇺' },
  { id: 'auckland', city: 'Auckland', country: 'New Zealand', timeZone: 'Pacific/Auckland', flag: '🇳🇿' },
] as const;

export const DEFAULT_PINNED_CITY_IDS = ['london', 'accra', 'new-york', 'berlin', 'mumbai', 'tokyo'] as const;

export interface FormattedCityClock {
  id: string;
  city: string;
  country: string;
  timeZone: string;
  flag: string;
  time: string;
  date: string;
  hour24: number;
  isDaytime: boolean;
  offsetLabel: string;
}

export function formatCityClock(city: WorldCity, now: Date, locale = 'en-US'): FormattedCityClock {
  let time = '';
  let date = '';
  let hour24 = now.getUTCHours();
  let offsetLabel = 'UTC';

  try {
    time = new Intl.DateTimeFormat(locale, {
      timeZone: city.timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(now);

    date = new Intl.DateTimeFormat(locale, {
      timeZone: city.timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    }).format(now);

    const hourStr = new Intl.DateTimeFormat('en-US', {
      timeZone: city.timeZone,
      hour: 'numeric',
      hour12: false,
    }).format(now);
    hour24 = Number(hourStr) % 24;

    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: city.timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(now);
    offsetLabel = parts.find((p) => p.type === 'timeZoneName')?.value ?? city.timeZone;
  } catch {
    time = now.toISOString().slice(11, 19);
    date = now.toISOString().slice(0, 10);
  }

  return {
    ...city,
    time,
    date,
    hour24,
    isDaytime: hour24 >= 7 && hour24 < 19,
    offsetLabel,
  };
}

export function buildMultiZoneSchedule(
  utcHour: number,
  utcMinute: number,
  cityIds: string[],
  locale = 'en-US'
): Array<{ city: WorldCity; localTime: string; isBusinessHour: boolean }> {
  const ref = new Date();
  ref.setUTCHours(utcHour, utcMinute, 0, 0);

  return cityIds
    .map((id) => WORLD_CLOCK_CITIES.find((c) => c.id === id))
    .filter((c): c is WorldCity => Boolean(c))
    .map((city) => {
      const formatted = formatCityClock(city, ref, locale);
      return {
        city,
        localTime: `${formatted.time.slice(0, 5)} (${formatted.offsetLabel})`,
        isBusinessHour: formatted.hour24 >= 8 && formatted.hour24 <= 18,
      };
    });
}
