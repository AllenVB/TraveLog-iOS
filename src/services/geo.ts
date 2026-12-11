import * as Location from 'expo-location';
import { daysBetween, today, type DayString } from '@/lib/dates';
import { fetchJson } from './http';

/**
 * Geocoding and weather use Open-Meteo, which needs no API key — so no secret ships in the app.
 * Reverse geocoding of the device position uses the OS geocoder (Apple Maps on iOS).
 */

export type CityMatch = {
  name: string;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  admin: string | null;
};

type GeocodingResponse = {
  results?: {
    name: string;
    country?: string;
    country_code?: string;
    latitude: number;
    longitude: number;
    admin1?: string;
  }[];
};

export async function searchCities(query: string): Promise<CityMatch[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url =
    'https://geocoding-api.open-meteo.com/v1/search?count=6&language=tr&format=json&name=' +
    encodeURIComponent(q);
  const data = await fetchJson<GeocodingResponse>(url);
  return (data.results ?? []).map((r) => ({
    name: r.name,
    country: r.country ?? '',
    countryCode: r.country_code ?? '',
    latitude: r.latitude,
    longitude: r.longitude,
    admin: r.admin1 ?? null,
  }));
}

// WMO weather interpretation codes → Turkish label + emoji.
const WMO: Record<number, [string, string]> = {
  0: ['Açık', '☀️'],
  1: ['Az bulutlu', '🌤'],
  2: ['Parçalı bulutlu', '⛅️'],
  3: ['Kapalı', '☁️'],
  45: ['Sisli', '🌫'],
  48: ['Kırağılı sis', '🌫'],
  51: ['Hafif çisenti', '🌦'],
  53: ['Çisenti', '🌦'],
  55: ['Yoğun çisenti', '🌧'],
  61: ['Hafif yağmur', '🌦'],
  63: ['Yağmurlu', '🌧'],
  65: ['Kuvvetli yağmur', '🌧'],
  66: ['Dondurucu yağmur', '🌧'],
  67: ['Dondurucu yağmur', '🌧'],
  71: ['Hafif kar', '🌨'],
  73: ['Karlı', '❄️'],
  75: ['Yoğun kar', '❄️'],
  77: ['Kar taneleri', '🌨'],
  80: ['Sağanak', '🌦'],
  81: ['Sağanak', '🌧'],
  82: ['Şiddetli sağanak', '⛈'],
  85: ['Kar sağanağı', '🌨'],
  86: ['Kar sağanağı', '🌨'],
  95: ['Gök gürültülü', '⛈'],
  96: ['Dolu ve fırtına', '⛈'],
  99: ['Dolu ve fırtına', '⛈'],
};

function describe(code: number): [string, string] {
  return WMO[code] ?? ['Bilinmiyor', '🌡'];
}

type CurrentResponse = {
  current?: { temperature_2m: number; relative_humidity_2m: number; weather_code: number };
};
type DailyResponse = {
  daily?: { weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] };
};

/**
 * Weather for the memory's day: current conditions for today, the daily record for past days,
 * and the forecast for plans up to 15 days ahead. Returns null when no data exists for that day.
 */
export async function weatherFor(lat: number, lon: number, day: DayString): Promise<string | null> {
  const offset = daysBetween(today(), day);
  const coords = `latitude=${lat}&longitude=${lon}&timezone=auto`;

  if (offset === 0) {
    const data = await fetchJson<CurrentResponse>(
      `https://api.open-meteo.com/v1/forecast?${coords}&current=temperature_2m,relative_humidity_2m,weather_code`,
    );
    if (!data.current) return null;
    const [label, emoji] = describe(data.current.weather_code);
    return `${emoji} ${Math.round(data.current.temperature_2m)}°C · ${label} · nem %${data.current.relative_humidity_2m}`;
  }
  if (offset > 15) return null;

  const host = offset < -90 ? 'archive-api.open-meteo.com/v1/archive' : 'api.open-meteo.com/v1/forecast';
  const data = await fetchJson<DailyResponse>(
    `https://${host}?${coords}&start_date=${day}&end_date=${day}&daily=weather_code,temperature_2m_max,temperature_2m_min`,
  );
  const d = data.daily;
  if (!d || d.weather_code.length === 0 || d.weather_code[0] == null) return null;
  const [label, emoji] = describe(d.weather_code[0]);
  const prefix = offset > 0 ? 'Tahmin: ' : '';
  return `${prefix}${emoji} ${Math.round(d.temperature_2m_min[0])}°–${Math.round(d.temperature_2m_max[0])}°C · ${label}`;
}

export type CurrentPlace = { city: string; country: string; countryCode: string; latitude: number; longitude: number };

/**
 * Asks for when-in-use location permission (only when the user taps "use my location")
 * and resolves the device position to a city. Returns null if denied or unresolvable.
 */
export async function locateMe(): Promise<CurrentPlace | 'denied' | null> {
  const current = await Location.getForegroundPermissionsAsync();
  let granted = current.granted;
  if (!granted && current.canAskAgain) {
    granted = (await Location.requestForegroundPermissionsAsync()).granted;
  }
  if (!granted) return 'denied';

  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  const [place] = await Location.reverseGeocodeAsync({
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
  });
  if (!place) return null;
  return {
    city: place.city ?? place.subregion ?? place.region ?? '',
    country: place.country ?? '',
    countryCode: place.isoCountryCode ?? '',
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
  };
}
