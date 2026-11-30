// A Spotify playlist (or album, artist, track) per routine, opened in the Spotify app.
// The page only links to it: no Spotify login, no player, no server.

export interface SpotifyRef {
  type: "playlist" | "album" | "artist" | "track";
  id: string;
}

const TYPES = "playlist|album|artist|track";

/** Accepts open.spotify.com links (with ?si=..., /intl-xx/), spotify: URIs. */
export function parseSpotify(input: string): SpotifyRef | null {
  const text = input.trim();
  const uri = new RegExp(`^spotify:(${TYPES}):([A-Za-z0-9]{10,40})$`).exec(text);
  if (uri) return { type: uri[1] as SpotifyRef["type"], id: uri[2] };
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.hostname !== "open.spotify.com") return null;
  const m = new RegExp(`^/(?:intl-[a-z-]+/)?(${TYPES})/([A-Za-z0-9]{10,40})/?$`, "i").exec(url.pathname);
  return m ? { type: m[1].toLowerCase() as SpotifyRef["type"], id: m[2] } : null;
}

/** An https link: on a tablet with Spotify installed it opens the app, otherwise the web player. */
export function spotifyUrl(ref: SpotifyRef): string {
  return `https://open.spotify.com/${ref.type}/${ref.id}`;
}
