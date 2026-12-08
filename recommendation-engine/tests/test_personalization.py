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


def profile_of(*favorites):
    return {"favorites": list(favorites)}


def scores_by_id(results):
    return {result["id"]: result["score"] for result in results}


def test_favorited_songs_are_excluded_even_when_id_types_differ():
    songs = [song("1", "rock"), song("2", "rock")]
    profile = profile_of(song(1, "rock"))

    results = get_recommendations(songs, genre="rock", profile=profile)

    assert [r["id"] for r in results] == ["2"]


def test_genre_and_mood_affinity_from_favorites_without_filters():
    songs = [song("jazz", "jazz", "calm"), song("rock", "rock", "energetic")]
    profile = profile_of(song("f1", "jazz", "calm"), song("f2", "jazz", "calm"))

    scores = scores_by_id(get_recommendations(songs, profile=profile))

    assert scores["jazz"] - scores["rock"] == 10.0


def test_affinity_scales_with_share_of_favorites():
    songs = [song("jazz", "jazz")]
    profile = profile_of(song("f1", "jazz"), song("f2", "rock"))

    results = get_recommendations(songs, profile=profile)

    assert results[0]["score"] == 13.0


def test_favorite_artist_gets_five_point_boost():
    songs = [
        song("liked_artist", "rock", artist="Loved Band"),
        song("other_artist", "rock", artist="Someone Else"),
    ]
    profile = profile_of(song("f1", "pop", artist="loved band"))

    scores = scores_by_id(get_recommendations(songs, genre="rock", profile=profile))

    assert scores["liked_artist"] - scores["other_artist"] == 5.0


def test_tempo_close_to_favorites_median_scores_higher():
    songs = [
        song("near", "rock", tempo=120),
        song("far", "rock", tempo=80),
    ]
    profile = profile_of(
        song("f1", "pop", tempo=110),
        song("f2", "pop", tempo=120),
        song("f3", "pop", tempo=130),
    )

    scores = scores_by_id(get_recommendations(songs, genre="rock", profile=profile))

    assert scores["near"] - scores["far"] == 5.0


def test_tempo_ignored_when_favorites_have_no_tempo():
    songs = [song("a", "rock", tempo=120)]
    profile = profile_of(song("f1", "pop"))

    results = get_recommendations(songs, genre="rock", profile=profile)

    assert results[0]["score"] == 55.0


def test_profile_does_not_admit_songs_outside_requested_filters():
    songs = [song("jazz", "jazz", "calm")]
    profile = profile_of(song("f1", "jazz", "calm"))

    assert get_recommendations(songs, genre="rock", profile=profile) == []


def test_empty_profile_scores_same_as_no_profile():
    songs = [song("a", "rock", "calm", popularity=30), song("b", "pop", popularity=70)]

    assert get_recommendations(songs, profile={"favorites": []}) == get_recommendations(songs)


def test_without_filters_or_profile_ranks_by_discovery():
    songs = [song("popular", popularity=90), song("hidden", popularity=10)]

    results = get_recommendations(songs)

    assert [r["id"] for r in results] == ["hidden", "popular"]
