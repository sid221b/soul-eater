import { Meadow } from "./Meadow";
import { Plant } from "./Plants";
import s from "./garden.module.css";

export function MergeGardenPreview() {
  return (
    <div className={s.preview} aria-hidden="true">
      <Meadow/>
      {[1, 3, 4].map(level => <span key={level}><Plant level={level}/></span>)}
    </div>
  );
}
