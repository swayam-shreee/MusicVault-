
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";

import DiscoverMusic from "../pages/DiscoverMusic";
import { supabase } from "../lib/supabase";

vi.mock("../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(),
    },
  },
}));

function signedOut() {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: { session: null },
    error: null,
  });
}

function signedIn(token = "access-token-123") {
  vi.mocked(supabase.auth.getSession).mockResolvedValue({
    data: { session: { access_token: token } },
    error: null,
  });
}

function respondWith(body, ok = true) {
  return { ok, status: ok ? 200 : 500, json: async () => body };
}

function clickGenerate() {
  fireEvent.click(
    screen.getByRole("button", { name: "Generate Recommendations" })
  );
}

// Mock recommendation data returned by the backend
const mockRecommendations = [
  {
    id: 2,
    title: "Believer",
    artist: "Imagine Dragons",
    genre: "rock",
    mood: "energetic",
    popularity: 50,
    score: 95,
  },
  {
    id: 5,
    title: "Numb",
    artist: "Linkin Park",
    genre: "rock",
    mood: "energetic",
    popularity: 50,
    score: 95,
  },
];

describe("Discover Music", () => {

  // Mock fetch before every test
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    signedOut();
  });

  // Clean up rendered components and mocks after every test
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows a Discover Music page heading", () => {
    render(<DiscoverMusic />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Discover Music" })
    ).toBeTruthy();
  });

  // TEST 1: Verify the recommendation interface renders
  it("renders genre and mood selectors", () => {
    render(<DiscoverMusic />);

    expect(screen.getByLabelText("Genre")).toBeTruthy();
    expect(screen.getByLabelText("Mood")).toBeTruthy();

    expect(
      screen.getByRole("button", {
        name: "Generate Recommendations",
      })
    ).toBeTruthy();
  });

  // TEST 2: Verify users can change their preferences
  it("allows users to change genre and mood", () => {
    render(<DiscoverMusic />);

    fireEvent.change(screen.getByLabelText("Genre"), {
      target: { value: "jazz" },
    });

    fireEvent.change(screen.getByLabelText("Mood"), {
      target: { value: "calm" },
    });

    expect(screen.getByLabelText("Genre").value).toBe("jazz");
    expect(screen.getByLabelText("Mood").value).toBe("calm");
  });

  // TEST 3: Verify the correct API request is generated
  it("calls the recommendation API with selected preferences", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        recommendations: mockRecommendations,
        total: 2,
      }),
    });

    render(<DiscoverMusic />);

    fireEvent.change(screen.getByLabelText("Genre"), {
      target: { value: "jazz" },
    });

    fireEvent.change(screen.getByLabelText("Mood"), {
      target: { value: "calm" },
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "Generate Recommendations",
      })
    );

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledTimes(1);
    });

    const requestUrl = fetch.mock.calls[0][0];
    const url = new URL(requestUrl);

    expect(url.pathname).toBe("/api/v1/recommendations");
    expect(url.searchParams.get("genre")).toBe("jazz");
    expect(url.searchParams.get("mood")).toBe("calm");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  // TEST 4: Verify recommendations display correctly
  it("displays recommended songs and artists", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        recommendations: mockRecommendations,
        total: 2,
      }),
    });

    render(<DiscoverMusic />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Generate Recommendations",
      })
    );

    expect(await screen.findByText("Believer")).toBeTruthy();
    expect(screen.getByText("Imagine Dragons")).toBeTruthy();
    expect(screen.getByText("Numb")).toBeTruthy();
    expect(screen.getByText("Linkin Park")).toBeTruthy();

    expect(
      screen.getByText("2 recommendations found")
    ).toBeTruthy();
  });

  // TEST 5: Verify API failures are handled
  it("displays an error when the API request fails", async () => {
    fetch.mockRejectedValue(
      new Error("Failed to fetch")
    );

    render(<DiscoverMusic />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Generate Recommendations",
      })
    );

    const errorMessage = await screen.findByRole("alert");

    expect(errorMessage.textContent).toContain(
      "Failed to fetch"
    );
  });

  // TEST 6: Verify empty results are handled
  it("handles empty recommendation results", async () => {
    fetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        recommendations: [],
        total: 0,
      }),
    });

    render(<DiscoverMusic />);

    fireEvent.click(
      screen.getByRole("button", {
        name: "Generate Recommendations",
      })
    );

    expect(
      await screen.findByText(
        "No matching songs found. Try another genre or mood."
      )
    ).toBeTruthy();
  });

  // TEST 7: Signed-in users get personalized results
  it("sends the Supabase access token when signed in", async () => {
    signedIn("token-abc");
    fetch.mockResolvedValue(respondWith({ recommendations: [], total: 0 }));

    render(<DiscoverMusic />);
    clickGenerate();

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    const options = fetch.mock.calls[0][1];
    expect(options.headers.Authorization).toBe("Bearer token-abc");
  });

  // TEST 8: Guests are served without a token or favorite buttons
  it("sends no token and shows no favorite buttons for guests", async () => {
    fetch.mockResolvedValue(
      respondWith({ recommendations: mockRecommendations, total: 2 })
    );

    render(<DiscoverMusic />);
    clickGenerate();

    expect(await screen.findByText("Believer")).toBeTruthy();
    expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined();
    expect(screen.queryByRole("button", { name: /favorites/i })).toBeNull();
  });

  // TEST 9: "Any" lets saved preferences and favorites drive results
  it("omits genre and mood when Any is selected", async () => {
    fetch.mockResolvedValue(respondWith({ recommendations: [], total: 0 }));

    render(<DiscoverMusic />);

    fireEvent.change(screen.getByLabelText("Genre"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Mood"), { target: { value: "" } });
    clickGenerate();

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.searchParams.has("genre")).toBe(false);
    expect(url.searchParams.has("mood")).toBe(false);
  });

  // TEST 10: Genre choices match the catalog
  it("offers the catalog's genres", () => {
    render(<DiscoverMusic />);

    const values = Array.from(screen.getByLabelText("Genre").options).map(
      (option) => option.value
    );

    expect(values).toEqual(
      expect.arrayContaining(["", "electronic", "folk", "r&b", "indie"])
    );
  });

  // TEST 11: Saving a favorite
  it("saves a recommendation to favorites", async () => {
    signedIn("token-abc");
    fetch
      .mockResolvedValueOnce(
        respondWith({ recommendations: mockRecommendations, total: 2 })
      )
      .mockResolvedValueOnce({ ok: true, status: 201, json: async () => ({}) });

    render(<DiscoverMusic />);
    clickGenerate();

    const heart = await screen.findByRole("button", {
      name: "Add Believer to favorites",
    });
    fireEvent.click(heart);

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));

    const [url, options] = fetch.mock.calls[1];
    expect(new URL(url).pathname).toBe("/api/v1/me/favorites");
    expect(options.method).toBe("POST");
    expect(options.headers.Authorization).toBe("Bearer token-abc");
    expect(JSON.parse(options.body)).toEqual({ songId: 2 });

    await waitFor(() =>
      expect(heart.getAttribute("aria-pressed")).toBe("true")
    );
  });

  // TEST 12: Favorite failures are reported
  it("shows an error when saving a favorite fails", async () => {
    signedIn();
    fetch
      .mockResolvedValueOnce(
        respondWith({ recommendations: mockRecommendations, total: 2 })
      )
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) });

    render(<DiscoverMusic />);
    clickGenerate();

    fireEvent.click(
      await screen.findByRole("button", { name: "Add Numb to favorites" })
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Could not save Numb to favorites");
  });
});
