import pytest

from src.recommender import get_recommendations


def song(song_id, genre=None, mood=None, popularity=50, artist=None, tempo=None):
    return {
        "id": song_id,
        "genre": genre,
        "mood": mood,
        "popularity": popularity,
        "artist": artist if artist is not None else f"artist-{song_id}",
        "tempo": tempo,
    }


def scores_by_id(results):
    return {result["id"]: result["score"] for result in results}


# --- Weighting -------------------------------------------------------------


def test_discovery_gap_within_genre_is_sixteen_points():
    songs = [song("obscure", "rock", popularity=10), song("mainstream", "rock", popularity=90)]

    scores = scores_by_id(get_recommendations(songs, genre="rock"))

    assert scores["obscure"] - scores["mainstream"] == 16.0


def test_genre_only_match_beats_obscure_mood_only_match():
    songs = [
        song("genre_only", "rock", "sad", popularity=100),
        song("mood_only", "jazz", "energetic", popularity=0),
    ]

    results = get_recommendations(songs, genre="rock", mood="energetic")

    assert [r["id"] for r in results] == ["genre_only", "mood_only"]


# --- Genre normalization and close matches ---------------------------------


def test_hyphen_and_case_differences_count_as_exact_genre_match():
    songs = [song("a", " Hip Hop ", popularity=100)]

    results = get_recommendations(songs, genre="hip-hop")

    assert results[0]["score"] == 45.0


def test_close_genre_gets_partial_credit():
    songs = [song("close", "indie rock", popularity=100)]

    results = get_recommendations(songs, genre="rock")

    assert results[0]["score"] == 25.0


def test_exact_genre_outranks_close_genre_at_equal_popularity():
    songs = [song("close", "indie rock"), song("exact", "rock")]

    results = get_recommendations(songs, genre="rock")

    assert [r["id"] for r in results] == ["exact", "close"]


def test_unrelated_genre_with_shared_punctuation_is_not_close():
    songs = [song("rnb", "r&b")]

    assert get_recommendations(songs, genre="rock") == []


# --- Malformed rows --------------------------------------------------------


def test_rows_without_id_are_skipped():
    songs = [{"genre": "rock"}, {"id": None, "genre": "rock"}, song("ok", "rock")]

    results = get_recommendations(songs, genre="rock")

    assert [r["id"] for r in results] == ["ok"]


def test_non_dict_rows_are_skipped():
    songs = ["not a song", None, song("ok", "rock")]

    results = get_recommendations(songs, genre="rock")

    assert [r["id"] for r in results] == ["ok"]


def test_non_numeric_popularity_gets_neutral_bonus():
    songs = [song("weird", "rock", popularity="very popular")]

    results = get_recommendations(songs, genre="rock")

    assert results[0]["score"] == 55.0


# --- Artist diversity ------------------------------------------------------


def test_at_most_two_songs_per_artist():
    songs = [
        song("a1", "rock", popularity=1, artist="Same Band"),
        song("a2", "rock", popularity=2, artist="same band"),
        song("a3", "rock", popularity=3, artist="Same Band "),
        song("b1", "rock", popularity=90, artist="Other Band"),
    ]

    results = get_recommendations(songs, genre="rock", limit=3)

    assert [r["id"] for r in results] == ["a1", "a2", "b1"]


def test_songs_without_artist_are_not_capped():
    songs = [{"id": str(i), "genre": "rock", "popularity": i} for i in range(4)]

    results = get_recommendations(songs, genre="rock")

    assert len(results) == 4


# --- Input validation ------------------------------------------------------


@pytest.mark.parametrize("profile", ["jazz", ["a"], {"favorites": "jazz"}])
def test_invalid_profile_raises(profile):
    with pytest.raises(ValueError):
        get_recommendations([song("a", "rock")], profile=profile)
