# MERIDIAN — Weather Dashboard

Real-time meteorological dashboard built with React, TypeScript, Tailwind CSS, and the Open-Meteo REST APIs.

## Features

- **Real-Time Weather & Air Quality**: Live conditions, 24-hour interactive telemetry, 7-day forecast, solar trajectory, and US AQI + pollutant breakdown (`PM2.5`, `PM10`, `CO`, `NO2`, `O3`, `SO2`) via Open-Meteo APIs (no API key required).
- **Search & Geolocation**: Autocomplete city search, direct `lat, lon` coordinate lookup, and browser geolocation (`Locate Me`).
- **Saved Stations**: Pinned locations persisted in `localStorage` with live mini weather summaries.
- **4 Selectable Themes**: Observatory, Forest, Alpine, and Daylight.
- **API JSON Inspector**: Live inspection of REST request URLs, HTTP status codes, response latency, and formatted JSON payloads.

## Running in VS Code

1. Open the project folder in **VS Code**.
2. Open the integrated terminal (`Ctrl + \`` or `Terminal -> New Terminal`).
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Open the local URL shown in the terminal (default `http://localhost:3000`).

## Production Build

```bash
npm run build
```

## Project Structure

- `src/App.tsx` — Main dashboard layout, navigation, theme switcher, and state orchestration
- `src/services/weatherApi.ts` — REST API client, input validation, AbortController handling, and error types
- `src/utils/weatherFormatters.ts` — Unit conversions, WMO weather labels, and time/coordinate formatters
- `src/components/SearchLocationBar.tsx` — Geocoding search input with keyboard navigation and validation
- `src/components/LocationSidebar.tsx` — Saved stations, recent searches, and unit preferences
- `src/components/HourlyChart.tsx` — Interactive 24-hour SVG chart and horizontally scrollable hourly cards
- `src/components/DailyForecastList.tsx` — 7-day forecast list with expandable daily details
- `src/components/AirQualityCard.tsx` — US AQI gauge and pollutant grid
- `src/components/SolarPathCard.tsx` — Sunrise/sunset arc visualization
- `src/components/ApiInspectorDrawer.tsx` — Live REST JSON payload inspector
- `src/components/WeatherIcon.tsx` — Custom geometric SVG weather icons
