import SongList from "./SongList";
import "./Browse.css";

function Browse({ favorites }) {
  return <SongList mode="browse" favorites={favorites} />;
}

export default Browse;
