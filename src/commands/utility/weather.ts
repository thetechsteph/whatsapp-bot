import { config } from '../../config/config.js';
import { fetchJson } from '../../utils/http.js';
import type { Command } from '../types.js';
import { CommandError } from '../types.js';

interface WeatherResponse {
    name?: string;
    sys?: { country?: string };
    main?: { temp: number; feels_like: number; humidity: number };
    weather?: { description: string }[];
    wind?: { speed: number };
}

export const weatherCommand: Command = {
    name: 'weather',
    description: 'Current weather for a city (OpenWeatherMap).',
    category: 'utility',
    usage: '<city>',
    examples: ['{p}weather Lagos', '{p}weather London, UK'],
    minArgs: 1,
    cooldownSeconds: 5,
    needsConfig: 'Set OPENWEATHER_API_KEY',
    isAvailable: () => Boolean(config.openWeatherKey),
    async run(ctx) {
        const url =
            'https://api.openweathermap.org/data/2.5/weather' +
            `?q=${encodeURIComponent(ctx.text)}&units=metric&appid=${config.openWeatherKey}`;

        const { status, data } = await fetchJson<WeatherResponse>(url);
        if (status === 404) throw new CommandError(`🌦️ I could not find "${ctx.text}".`);
        if (status !== 200 || !data?.main) throw new CommandError('🌦️ The weather service is not responding right now.');

        await ctx.reply(
            [
                `🌦️ *${data.name ?? ctx.text}${data.sys?.country ? `, ${data.sys.country}` : ''}*`,
                `${data.weather?.[0]?.description ?? 'No description'}`,
                `🌡️ ${Math.round(data.main.temp)}°C (feels like ${Math.round(data.main.feels_like)}°C)`,
                `💧 Humidity: ${data.main.humidity}%`,
                ...(data.wind ? [`💨 Wind: ${data.wind.speed} m/s`] : []),
            ].join('\n'),
        );
    },
};
