import { useEffect, useState } from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:3001";

const SPOTIFY_ERROR_MESSAGES = {
  SPOTIFY_AUTH_DENIED:
    "Spotify authorization was denied. Please try connecting again.",
  SPOTIFY_CODE_MISSING:
    "Spotify authorization could not be completed. Please try again.",
  SPOTIFY_TOKEN_EXCHANGE_FAILED:
    "Unable to connect to Spotify right now. Please try again later.",
};

const TRACKS_SHOWN = 10;

// The backend sends the browser back here with ?spotify=connected or
// ?spotify=error&reason=<code> after the Spotify login finishes.
function readSpotifyResult() {
  const params = new URLSearchParams(window.location.search);

  return {
    status: params.get("spotify"),
    reason: params.get("reason"),
  };
}

function Home({ goToLogin }) {
  const [spotifyResult] = useState(readSpotifyResult);
  const connected = spotifyResult.status === "connected";
  const failed = spotifyResult.status === "error";

  const [tracks, setTracks] = useState(null);
  const [tracksError, setTracksError] = useState("");

  useEffect(() => {
    if (!connected) {
      return undefined;
    }

    let cancelled = false;

    fetch(`${API_BASE_URL}/api/spotify/top-tracks`, {
      credentials: "include",
    })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            body.message || "Unable to load your Spotify tracks."
          );
        }

        return body;
      })
      .then((body) => {
        if (!cancelled) {
          setTracks(body.tracks || []);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setTracksError(error.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [connected]);

  function handleSpotifyConnect() {
    window.location.assign(`${API_BASE_URL}/api/auth/spotify`);
  }

  return (
    <div className="vault-home-page">
      <div className="vault-home-card">
        {/* Decorative vault door banner (pure CSS) */}
        <div className="vault-home-banner" aria-hidden="true">
          <div className="vault-home-door">
            <div className="vault-home-core">♫</div>
          </div>
        </div>

        <div className="vault-home-body">
          <h1>Music Vault</h1>

          <p className="vault-home-subtitle">
            Discover music beyond the usual recommendations.
          </p>

          <p className="vault-home-description">
            Music Vault helps you explore personalized songs, hidden gems,
            and lesser-known artists based on the music you already enjoy.
          </p>

          {failed && (
            <p className="vault-home-alert" role="alert">
              {SPOTIFY_ERROR_MESSAGES[spotifyResult.reason] ||
                "Spotify connection failed. Please try again."}
            </p>
          )}

          {connected ? (
            <div className="vault-home-connected">
              <p className="vault-home-connected-badge" role="status">
                ✓ Connected to Spotify
              </p>

              {tracksError && (
                <p className="vault-home-alert" role="alert">
                  {tracksError}
                </p>
              )}

              {!tracksError && tracks === null && (
                <p className="vault-home-tracks-note">
                  Loading your top tracks…
                </p>
              )}

              {tracks !== null && tracks.length === 0 && (
                <p className="vault-home-tracks-note">
                  Spotify has no listening history for this account yet.
                </p>
              )}

              {tracks !== null && tracks.length > 0 && (
                <>
                  <h2 className="vault-home-tracks-title">
                    Your top {Math.min(tracks.length,TRACKS_SHOWN)} tracks
                  </h2>

                  <ol className="vault-home-tracks">
                    {tracks.slice(0, TRACKS_SHOWN).map((track, index) => (
                      <li key={track.id || index}>
                        <span className="vault-home-track-name">
                          {track.name}
                        </span>
                        <span className="vault-home-track-artist">
                          {(track.artists || [])
                            .map((artist) => artist.name)
                            .join(", ")}
                        </span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          ) : (
            <button
              className="vault-home-spotify"
              onClick={handleSpotifyConnect}
            >
              Connect to Spotify
            </button>
          )}

          <div className="vault-home-divider">
            <span>or</span>
          </div>

          <button
            className="vault-home-register"
            onClick={goToLogin}
          >
            Continue with Music Vault
          </button>
        </div>
      </div>
    </div>
  );
}

export default Home;