
import { useState } from "react";
import { useFavorites } from "../lib/useFavorites";
import Header from "../Dashcomponents/Header";
import Sidebar from "../Dashcomponents/Sidebar";
import ApplePlaylist from "../Dashcomponents/ApplePlaylist";
import LocalPlaylist from "../Dashcomponents/LocalPlaylist";
import MusicPlayer from "../Dashcomponents/MusicPlayer";
import LikedSongs from "../Dashcomponents/LikedSongs";
import Browse from "../Dashcomponents/Browse";
import TopSongs from "../Dashcomponents/TopSongs";
import DiscoverMusic from "./DiscoverMusic";


function Dashboard() {
  const [activeSection, setActiveSection] = useState("home");
  const favorites = useFavorites();
  const [selectedSong, setSelectedSong] = useState(null);

  function changeSection(section) {
    if (section !== activeSection) setSelectedSong(null);
    setActiveSection(section);
  }

  return (
    <div className="dashboard-layout">
      <Header />

      <div className="dashboard-body">
        <Sidebar
          activeSection={activeSection}
          onSectionChange={changeSection}
        />

        <main className="dashboard-main">
          {favorites.error && (
            <div role="alert" className="songlist-error">
              {favorites.error} <button type="button" onClick={favorites.retry}>Retry favorites</button>
            </div>
          )}
          {activeSection === "liked" && <LikedSongs favorites={favorites} />}
          {activeSection === "home" && (
            <>
              {/* BANNER: "Home" + vault image */}
              <section className="home-banner">
                <h1>Home</h1>
                <div className="home-banner-art" aria-hidden="true" />
              </section>

              <Browse favorites={favorites} title="Recently Played" />
            </>
          )}
          {activeSection === "browse" && <Browse favorites={favorites} />}
          {activeSection === "apple" && (
            <ApplePlaylist selectedSong={selectedSong} onSelectSong={setSelectedSong} />
          )}
          {activeSection === "spotify2" && (
            <LocalPlaylist selectedSong={selectedSong} onSelectSong={setSelectedSong} />
          )}
          {activeSection === "top" && <TopSongs favorites={favorites} />}
          {activeSection === "playlists" && <h1>Playlists</h1>}
          {activeSection === "discover" && <DiscoverMusic />}
        </main>
      </div>

      <MusicPlayer song={selectedSong} />
    </div>
  );
}

export default Dashboard;
