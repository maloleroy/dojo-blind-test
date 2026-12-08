import { getUsersSavedTracks } from '../spotify/api/tracks/tracks';
import {
  checkStatus,
  checkToken,
  createSpotifyApiSource,
  toTracks,
} from './spotifyApiCommon';
import type { TrackSource } from './types';

// Stratégie 2 : même API officielle, mais via le client typé généré par orval
// depuis openapi.json (`npx orval`, voir orval.config.ts). Nécessite aussi un token.
export const orvalSource = (token: string): TrackSource =>
  createSpotifyApiSource('API Spotify (client orval)', async () => {
    checkToken(token);
    const response = await getUsersSavedTracks(
      { limit: 50 },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    checkStatus(response.status);
    if (response.status !== 200) {
      return [];
    }
    return toTracks(response.data.items);
  });
