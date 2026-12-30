import diorama from "./diorama.webp";
import s from "./dungeon.module.css";

/** A picture of the game's own 3D board. The landing page stays light by not running the scene. */
export function DungeonPreview() {
  return <img src={diorama.src} width={diorama.width} height={diorama.height} alt="" loading="lazy" className={s.preview} />;
}
