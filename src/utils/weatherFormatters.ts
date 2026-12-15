import type { PressureUnit, TemperatureUnit, WindUnit } from '../types/weather';

export type WeatherCategory =
  | 'clear'
  | 'partly-cloudy'
  | 'overcast'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunderstorm';

export interface WeatherConditionMeta {
  label: string;
  category: WeatherCategory;
  shortNote: string;
}

export function getWeatherCondition(code: number, isDay = true): WeatherConditionMeta {
  if (code === 0) {
    return {
      label: isDay ? 'Clear Sky' : 'Clear Night',
      category: 'clear',
      shortNote: isDay ? 'Unobstructed sunshine' : 'Clear nocturnal sky',
    };
  }
  if (code === 1) {
    return {
      label: 'Mainly Clear',
      category: 'partly-cloudy',
      shortNote: 'Isolated high clouds',
    };
  }
  if (code === 2) {
    return {
      label: 'Partly Cloudy',
      category: 'partly-cloudy',
      shortNote: 'Broken cloud cover',
    };
  }
  if (code === 3) {
    return {
      label: 'Overcast',
      category: 'overcast',
      shortNote: 'Full sky cloud layer',
    };
  }
  if (code === 45 || code === 48) {
    return {
      label: code === 48 ? 'Rime Fog' : 'Fog',
      category: 'fog',
      shortNote: 'Reduced surface visibility',
    };
  }
  if (code === 51 || code === 53 || code === 55 || code === 56 || code === 57) {
    return {
      label: code >= 56 ? 'Freezing Drizzle' : 'Drizzle',
      category: 'drizzle',
      shortNote: 'Light persistent mist',
    };
  }
  if (code === 61 || code === 63 || code === 65 || code === 66 || code === 67) {
    const label =
      code === 61
        ? 'Light Rain'
        : code === 63
          ? 'Moderate Rain'
          : code === 65
            ? 'Heavy Rain'
            : 'Freezing Rain';
    return {
      label,
      category: 'rain',
      shortNote: 'Steady precipitation',
    };
  }
  if (code === 71 || code === 73 || code === 75 || code === 77) {
    const label =
      code === 71
        ? 'Light Snow'
        : code === 73
          ? 'Moderate Snow'
          : code === 75
            ? 'Heavy Snow'
            : 'Snow Grains';
    return {
      label,
      category: 'snow',
      shortNote: 'Frozen precipitation',
    };
  }
  if (code === 80 || code === 81 || code === 82) {
    return {
      label: code === 82 ? 'Violent Showers' : code === 81 ? 'Moderate Showers' : 'Rain Showers',
      category: 'rain',
      shortNote: 'Passing convective showers',
    };
  }
  if (code === 85 || code === 86) {
    return {
      label: code === 86 ? 'Heavy Snow Showers' : 'Snow Showers',
      category: 'snow',
      shortNote: 'Intermittent snow squalls',
    };
  }
  if (code === 95 || code === 96 || code === 99) {
    return {
      label: code >= 96 ? 'Severe Thunderstorm' : 'Thunderstorm',
      category: 'thunderstorm',
      shortNote: code >= 96 ? 'Lightning and hail risk' : 'Electrical storm activity',
    };
  }
  return {
    label: 'Variable Conditions',
    category: 'partly-cloudy',
    shortNote: 'Mixed sky cover',
  };
}

export function convertTemp(celsius: number, unit: TemperatureUnit): number {
  return unit === 'fahrenheit' ? (celsius * 9) / 5 + 32 : celsius;
}

export function formatTemp(celsius: number, unit: TemperatureUnit, withUnit = true): string {
  const val = Math.round(convertTemp(celsius, unit));
  if (!withUnit) return `${val}°`;
  return `${val}°${unit === 'fahrenheit' ? 'F' : 'C'}`;
}

export function convertWind(kmh: number, unit: WindUnit): number {
  return unit === 'mph' ? kmh * 0.621371 : kmh;
}

export function formatWind(kmh: number, unit: WindUnit): string {
  const val = Math.round(convertWind(kmh, unit));
  return `${val} ${unit === 'mph' ? 'mph' : 'km/h'}`;
}

export function formatPressure(hpa: number, unit: PressureUnit): string {
  if (unit === 'inhg') {
    return `${(hpa * 0.02953).toFixed(2)} inHg`;
  }
  return `${Math.round(hpa)} hPa`;
}

export function formatVisibility(meters: number, windUnit: WindUnit): string {
  if (windUnit === 'mph') {
    const miles = meters / 1609.34;
    return `${miles >= 10 ? miles.toFixed(0) : miles.toFixed(1)} mi`;
  }
  const km = meters / 1000;
  return `${km >= 10 ? km.toFixed(0) : km.toFixed(1)} km`;
}

export function degToCardinal(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 22.5) % 16];
}

export function getUvAssessment(uv: number): {
  label: string;
  tone: 'emerald' | 'amber' | 'orange' | 'rose';
} {
  if (uv < 3) return { label: 'Low', tone: 'emerald' };
  if (uv < 6) return { label: 'Moderate', tone: 'amber' };
  if (uv < 8) return { label: 'High', tone: 'orange' };
  if (uv < 11) return { label: 'Very High', tone: 'rose' };
  return { label: 'Extreme', tone: 'rose' };
}

export function getAqiAssessment(aqi: number | null): {
  label: string;
  guidance: string;
  tone: 'emerald' | 'amber' | 'orange' | 'rose' | 'slate';
} {
  if (aqi === null || Number.isNaN(aqi)) {
    return {
      label: 'Unavailable',
      guidance: 'Air quality sensor data is not reported for this coordinate.',
      tone: 'slate',
    };
  }
  if (aqi <= 50) {
    return {
      label: 'Good',
      guidance: 'Clean atmospheric conditions suitable for all outdoor activity.',
      tone: 'emerald',
    };
  }
  if (aqi <= 100) {
    return {
      label: 'Moderate',
      guidance: 'Acceptable air quality; unusually sensitive individuals should pace exertion.',
      tone: 'amber',
    };
  }
  if (aqi <= 150) {
    return {
      label: 'Sensitive Groups',
      guidance: 'Sensitive groups may experience irritation during prolonged outdoor exertion.',
      tone: 'orange',
    };
  }
  if (aqi <= 200) {
    return {
      label: 'Unhealthy',
      guidance: 'Everyone may begin to experience respiratory effects outdoors.',
      tone: 'rose',
    };
  }
  return {
    label: 'Very Unhealthy',
    guidance: 'Health alert: reduce prolonged or heavy outdoor exertion.',
    tone: 'rose',
  };
}

export function formatCityClock(timezone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
  } catch {
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}

export function formatTimeOnly(isoLocalString: string): string {
  // Open-Meteo returns local timestamps like "2026-12-14T07:14"
  const parts = isoLocalString.split('T');
  if (parts.length === 2) {
    return parts[1].slice(0, 5);
  }
  return isoLocalString;
}

export function formatDayLabel(dateStr: string, index: number): { day: string; date: string } {
  if (index === 0) {
    const [, m, d] = dateStr.split('-').map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return { day: 'Today', date: `${months[(m || 1) - 1]} ${d}` };
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(dt);
  const date = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(dt);
  return { day, date };
}

export function formatCoordinates(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}°${latDir}, ${Math.abs(lon).toFixed(2)}°${lonDir}`;
}
