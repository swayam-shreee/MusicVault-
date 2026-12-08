"""Scoring rules for MusicVault recommendations.

Relevance (genre and mood match) decides whether a song is a candidate when
the caller asks for a genre or mood. Discovery, taste affinity and tempo then
order the candidates. The weights keep a genre match above everything else,
but give lesser-known songs a real edge within the same genre.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from dataclasses import dataclass, field
from statistics import median
from typing import Any

GENRE_EXACT_POINTS = 45.0
GENRE_PARTIAL_POINTS = 25.0
MOOD_POINTS = 20.0
DISCOVERY_MAX_POINTS = 20.0
GENRE_AFFINITY_MAX_POINTS = 6.0
MOOD_AFFINITY_MAX_POINTS = 4.0
FAVORITE_ARTIST_POINTS = 5.0
TEMPO_MAX_POINTS = 5.0
TEMPO_TOLERANCE_BPM = 40.0

MAX_POPULARITY = 100.0
NEUTRAL_POPULARITY = 50.0

_SEPARATORS = re.compile(r"[\s\-_/]+")


def normalize(value: Any) -> str:
    """Lowercase text and collapse hyphens, underscores and spaces."""
    if not isinstance(value, str):
        return ""
    return _SEPARATORS.sub(" ", value).strip().lower()


def to_number(value: Any) -> float | None:
    """Return a finite float, or None for missing or non-numeric values."""
    if value is None or isinstance(value, bool):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if math.isfinite(number) else None


@dataclass(frozen=True)
class TasteProfile:
    """What a user's favorite songs say about their taste."""

    favorite_ids: frozenset[str] = frozenset()
    artists: frozenset[str] = frozenset()
    genre_shares: dict[str, float] = field(default_factory=dict)
    mood_shares: dict[str, float] = field(default_factory=dict)
    tempo: float | None = None


EMPTY_PROFILE = TasteProfile()


def _shares(values: list[str], total: int) -> dict[str, float]:
    return {value: count / total for value, count in Counter(values).items() if value}


def build_taste_profile(favorites: list[Any]) -> TasteProfile:
    songs = [song for song in favorites if isinstance(song, dict)]
    if not songs:
        return EMPTY_PROFILE

    total = len(songs)
    tempos = [
        tempo
        for tempo in (to_number(song.get("tempo")) for song in songs)
        if tempo is not None and tempo > 0
    ]

    return TasteProfile(
        favorite_ids=frozenset(
            str(song["id"]) for song in songs if song.get("id") is not None
        ),
        artists=frozenset(
            artist for artist in (normalize(song.get("artist")) for song in songs) if artist
        ),
        genre_shares=_shares([normalize(song.get("genre")) for song in songs], total),
        mood_shares=_shares([normalize(song.get("mood")) for song in songs], total),
        tempo=median(tempos) if tempos else None,
    )


def genre_points(song_genre: str, requested_genre: str | None) -> float:
    if not requested_genre or not song_genre:
        return 0.0
    if song_genre == requested_genre:
        return GENRE_EXACT_POINTS
    if set(song_genre.split()) & set(requested_genre.split()):
        return GENRE_PARTIAL_POINTS
    return 0.0


def mood_points(song_mood: str, requested_mood: str | None) -> float:
    if requested_mood and song_mood == requested_mood:
        return MOOD_POINTS
    return 0.0


def discovery_points(raw_popularity: Any) -> float:
    """Lower popularity earns more, up to DISCOVERY_MAX_POINTS."""
    popularity = to_number(raw_popularity)
    if popularity is None:
        popularity = NEUTRAL_POPULARITY
    clamped = max(0.0, min(popularity, MAX_POPULARITY))
    return (MAX_POPULARITY - clamped) * DISCOVERY_MAX_POINTS / MAX_POPULARITY


def _tempo_points(raw_tempo: Any, preferred_tempo: float | None) -> float:
    tempo = to_number(raw_tempo)
    if tempo is None or preferred_tempo is None:
        return 0.0
    closeness = 1 - abs(tempo - preferred_tempo) / TEMPO_TOLERANCE_BPM
    return max(0.0, closeness) * TEMPO_MAX_POINTS


def taste_points(
    song: dict[str, Any],
    song_genre: str,
    song_mood: str,
    profile: TasteProfile,
) -> float:
    """Boost songs that resemble the user's favorites."""
    points = (
        profile.genre_shares.get(song_genre, 0.0) * GENRE_AFFINITY_MAX_POINTS
        + profile.mood_shares.get(song_mood, 0.0) * MOOD_AFFINITY_MAX_POINTS
        + _tempo_points(song.get("tempo"), profile.tempo)
    )
    if normalize(song.get("artist")) in profile.artists:
        points += FAVORITE_ARTIST_POINTS
    return points
