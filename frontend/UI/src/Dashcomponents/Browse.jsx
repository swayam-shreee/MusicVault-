import SongList from "./SongList";
import "./Browse.css";

function Browse({ favorites, title }) {
  return <SongList mode="browse" favorites={favorites} title={title} />;
}

export default Browse;
