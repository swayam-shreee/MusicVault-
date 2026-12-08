"""Rank candidate songs for a request; see src/scoring.py for the rules."""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterable, Iterator
from typing import Any

from src.scoring import (
    EMPTY_PROFILE,
    TasteProfile,
    build_taste_profile,
    discovery_points,
    genre_points,
    mood_points,
    normalize,
    taste_points,
)

MIN_LIMIT = 1
MAX_LIMIT = 50
MAX_SONGS_PER_ARTIST = 2


def _validate_limit(limit: Any) -> None:
    if not isinstance(limit, int) or isinstance(limit, bool):
        raise ValueError("limit must be an integer between 1 and 50")
    if limit < MIN_LIMIT or limit > MAX_LIMIT:
        raise ValueError("limit must be an integer between 1 and 50")


def _validate_filter(name: str, value: Any) -> None:
    if value is not None and not isinstance(value, str):
        raise ValueError(f"{name} must be a string")


def _parse_profile(profile: Any) -> TasteProfile:
    if profile is None:
        return EMPTY_PROFILE
    if not isinstance(profile, dict):
        raise ValueError("profile must be an object")
    favorites = profile.get("favorites", [])
    if not isinstance(favorites, list):
        raise ValueError("profile.favorites must be a list")
    return build_taste_profile(favorites)


def _candidate_songs(
    songs: Iterable[Any], excluded_ids: frozenset[str]
) -> Iterator[dict[str, Any]]:
    """Yield well-formed songs once each, skipping the user's favorites."""
    seen_ids: set[str] = set()
    for song in songs:
        if not isinstance(song, dict) or song.get("id") is None:
            continue
        song_id = str(song["id"])
        if song_id in seen_ids or song_id in excluded_ids:
            continue
        seen_ids.add(song_id)
        yield song


def _score_song(
    song: dict[str, Any],
    requested_genre: str | None,
    requested_mood: str | None,
    profile: TasteProfile,
) -> dict[str, Any] | None:
    song_genre = normalize(song.get("genre"))
    song_mood = normalize(song.get("mood"))

    relevance = genre_points(song_genre, requested_genre) + mood_points(
        song_mood, requested_mood
    )
    if (requested_genre or requested_mood) and relevance == 0:
        return None

    score = (
        relevance
        + discovery_points(song.get("popularity"))
        + taste_points(song, song_genre, song_mood, profile)
    )
    return {**song, "score": round(score, 2)}


def _limit_per_artist(ranked: list[dict[str, Any]], limit: int) -> list[dict[str, Any]]:
    selected: list[dict[str, Any]] = []
    artist_counts: Counter[str] = Counter()
    for song in ranked:
        if len(selected) == limit:
            break
        artist = normalize(song.get("artist"))
        if artist and artist_counts[artist] >= MAX_SONGS_PER_ARTIST:
            continue
        if artist:
            artist_counts[artist] += 1
        selected.append(song)
    return selected


def get_recommendations(
    songs: Iterable[Any],
    genre: str | None = None,
    mood: str | None = None,
    limit: int = 10,
    profile: dict[str, Any] | None = None,
) -> list[dict[str, Any]]:
    """Rank songs by relevance, discovery and the user's taste.

    When genre or mood is given, only songs matching at least one of them are
    returned. Songs already in the profile's favorites are excluded, and no
    artist appears more than MAX_SONGS_PER_ARTIST times.
    """
    _validate_limit(limit)
    _validate_filter("genre", genre)
    _validate_filter("mood", mood)
    taste = _parse_profile(profile)

    requested_genre = normalize(genre) or None
    requested_mood = normalize(mood) or None

    scored = (
        _score_song(song, requested_genre, requested_mood, taste)
        for song in _candidate_songs(songs, taste.favorite_ids)
    )
    ranked = sorted(
        (song for song in scored if song is not None),
        key=lambda song: (-song["score"], str(song["id"])),
    )
    return _limit_per_artist(ranked, limit)
