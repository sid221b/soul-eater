import { Artwork } from "./Artwork";
import { parseBoard, trace } from "./optics";

const board = parseBoard(String.raw`
  ..........
  .../...\..
  .....#....
  >../...\.T
  ..........
`);

export function LaserLabPreview() {
  return (
    <div style={{ display: "grid", alignItems: "center", background: "#111d30" }}>
      <Artwork board={board} mask={0} beam={trace(board, 0)} />
    </div>
  );
}
