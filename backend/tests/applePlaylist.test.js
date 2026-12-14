const { getApplePlaylist } = require("../src/services/applePlaylistService");

const ok = data => ({ ok: true, json: async () => data });
const chart = { feed: { results: Array.from({ length: 12 }, (_, index) => ({
  id: String(index + 1), name: `Song ${index + 1}`, artistName: "Artist",
  artworkUrl100: "https://is1-ssl.mzstatic.com/cover.jpg",
  url: "https://music.apple.com/us/song/example",
})) } };
const song = id => ({ kind: "song", trackId: id, previewUrl: `https://audio-ssl.itunes.apple.com/${id}.m4a`, trackViewUrl: "https://itunes.apple.com/us/song/example" });

describe("Apple Playlist", () => {
  test("keeps chart rank and exact IDs even when lookup returns a different order", async () => {
    const fetcher = jest.fn().mockResolvedValueOnce(ok(chart)).mockResolvedValueOnce(ok({ results: [song(2), song(1), { ...song(3), kind: "music-video" }] }));
    const result = await getApplePlaylist(fetcher);
    expect(result.songs).toHaveLength(10);
    expect(result.songs[0]).toMatchObject({ rank: 1, id: "1", title: "Song 1", previewUrl: song(1).previewUrl });
    expect(result.songs[1].previewUrl).toBe(song(2).previewUrl);
    expect(result.songs[2].previewUrl).toBeNull();
    expect(result.previewLookupFailed).toBe(false);
    expect(new URL(fetcher.mock.calls[1][0]).searchParams.get("id")).toBe("1,2,3,4,5,6,7,8,9,10");
  });
  test("keeps songs visible when the lookup service fails", async () => {
    const result = await getApplePlaylist(jest.fn().mockResolvedValueOnce(ok(chart)).mockRejectedValueOnce(new Error("offline")));
    expect(result.previewLookupFailed).toBe(true);
    expect(result.songs).toHaveLength(10);
    expect(result.songs.every(track => track.previewUrl === null)).toBe(true);
  });
  test("does not provide a preview without a store link", async () => {
    const result = await getApplePlaylist(jest.fn().mockResolvedValueOnce(ok(chart)).mockResolvedValueOnce(ok({ results: [{ ...song(1), trackViewUrl: null }] })));
    expect(result.songs[0].previewUrl).toBeNull();
  });
  test("rejects an invalid or failed chart", async () => {
    await expect(getApplePlaylist(jest.fn().mockResolvedValueOnce(ok({})))).rejects.toThrow("Invalid Apple chart response");
    await expect(getApplePlaylist(jest.fn().mockResolvedValueOnce({ ok: false, status: 503 }))).rejects.toThrow("503");
  });
  test("does not call lookup for an empty chart", async () => {
    const fetcher = jest.fn().mockResolvedValueOnce(ok({ feed: { results: [] } }));
    expect(await getApplePlaylist(fetcher)).toEqual({ songs: [], previewLookupFailed: false });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
