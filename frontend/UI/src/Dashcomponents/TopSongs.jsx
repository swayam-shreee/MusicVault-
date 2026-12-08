import SongList from "./SongList";
import "./TopSongs.css";

function TopSongs({ favorites }) {
  return <SongList mode="top" favorites={favorites} />;
}

export default TopSongs;
