const FEED_URL = "https://rss.marketingtools.apple.com/api/v2/us/music/most-played/10/songs.json";
const LOOKUP_URL = "https://itunes.apple.com/lookup";

async function fetchJson(url, fetcher) {
  const response = await fetcher(url, {
    signal: AbortSignal.timeout(10000),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Apple request failed (${response.status})`);
  return response.json();
}

function httpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

async function getApplePlaylist(fetcher = fetch) {
  const chart = await fetchJson(FEED_URL, fetcher);
  if (!Array.isArray(chart?.feed?.results)) throw new Error("Invalid Apple chart response");
  const songs = chart.feed.results.slice(0, 10);
  if (!songs.length) return { songs: [], previewLookupFailed: false };

  // Use the exact catalog IDs, not a title search that could match a cover/remix.
  const ids = songs.map(song => String(song.id)).filter(id => /^\d+$/.test(id));
  let results = [];
  let previewLookupFailed = false;
  if (ids.length) {
    const lookup = new URL(LOOKUP_URL);
    lookup.search = new URLSearchParams({ id: ids.join(","), country: "US", entity: "song" });
    try {
      const data = await fetchJson(lookup.toString(), fetcher);
      if (!Array.isArray(data?.results)) throw new Error("Invalid Apple lookup response");
      results = data.results;
    } catch {
      previewLookupFailed = true;
    }
  }
  const byId = new Map(results.filter(track => track.kind === "song").map(track => [String(track.trackId), track]));
  return {
    songs: songs.map((song, index) => {
      const track = byId.get(String(song.id));
      const storeUrl = httpsUrl(track?.trackViewUrl);
      return {
        id: String(song.id),
        rank: index + 1,
        title: song.name,
        artist: song.artistName,
        albumCover: httpsUrl(song.artworkUrl100),
        appleMusicUrl: httpsUrl(song.url),
        storeUrl,
        // Do not expose a preview without a corresponding store link.
        previewUrl: storeUrl ? httpsUrl(track?.previewUrl) : null,
      };
    }),
    previewLookupFailed,
  };
}

module.exports = { getApplePlaylist };
