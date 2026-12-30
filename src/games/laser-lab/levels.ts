import { parseBoard } from "./optics";

// / and \ rotate; A and B are their locked counterparts. # absorbs light.
// The minimum for each layout is checked against every orientation in tests.
function level(name: string, minimum: number, layout: string) {
  return { name, minimum, board: parseBoard(layout) };
}

export const levels = [
  level("First Light", 1, String.raw`
    ........
    .../../.
    ........
    ........
    >../....
    ......T.
    ........
  `),
  level("Downshift", 1, String.raw`
    .....v..
    ........
    ........
    .\.../..
    ........
    ........
    .T......
  `),
  level("About Face", 2, String.raw`
    ........
    ........
    ....\.T.
    ........
    ........
    ..../..<
    ........
  `),
  level("High Arc", 2, String.raw`
    ........
    ..\.../.
    ........
    ........
    T...../.
    ........
    ..^.....
  `),
  level("Crossover", 3, String.raw`
    ........
    ..\../..
    ........
    >..../..
    ........
    ../....T
    ........
  `),

  level("Barrier", 2, String.raw`
    .v..#...
    ....\..T
    ..#...#.
    ..#.../.
    .\..\...
    ....#...
    ........
  `),
  level("Underpass", 3, String.raw`
    ......T.
    ..#.....
    /.\....<
    ...##...
    ........
    ../...\.
    ..#.....
  `),
  level("Switchback", 3, String.raw`
    ........
    ...\..#.
    .\....\.
    ..##....
    ./..T..#
    >.....\.
    ...#....
  `),
  level("Cross Traffic", 4, String.raw`
    ......T.
    .\../...
    ..#....#
    ..#.....
    ./....\.
    .....#..
    .\..^./.
  `),
  level("Spiral", 4, String.raw`
    ...#....
    >../..\.
    .#..#...
    .\..../.
    ..#..#..
    ...\..\.
    .T....#.
  `),

  level("Locked In", 3, String.raw`
    ....v...
    .\..../.
    ..##....
    .......#
    .B..\../
    ...#....
    .A....T.
  `),
  level("False Start", 3, String.raw`
    ..#..../
    .\\..B..
    ...#..#.
    ....T...
    .A.#./.<
    ../.A.\.
    ....#...
  `),
  level("Return Line", 4, String.raw`
    .B..#...
    ...\...T
    .\..../.
    ..#..#..
    /...B...
    .../..A.
    .^.#..\.
  `),
  level("Foldback", 4, String.raw`
    ..#..\.B
    ..\...B.
    ./.T.B..
    >.....\.
    .#..#...
    ../..\./
    ...#..A.
  `),
  level("Slipstream", 5, String.raw`
    .B.v.#..
    .\..../.
    ..#..T..
    ..../..#
    ./...A.\
    .#./..\.
    ...#..A.
  `),

  level("Over & Under", 5, String.raw`
    .A..\.//
    .\.....<
    ..T..#..
    ...#...\
    ../...A.
    .B..\.B.
    ./..#.\B
  `),
  level("Backscatter", 5, String.raw`
    .#...B./
    ./.A.../
    .\.../..
    ..#...#.
    A../..T.
    .B.....\
    .\..#^..
  `),
  level("Inner Orbit", 6, String.raw`
    .\...B./
    ..A.../.
    ...#/..#
    ./..T..B
    #./..\..
    >.....\.
    .A.\.#/.
  `),
  level("Interference", 7, String.raw`
    .B..#.v.
    .A.../..
    \....../
    ..#/\...
    /....\..
    ./....\.
    \A./#..T
  `),
  level("Critical Mass", 8, String.raw`
    \...B//.
    .\..../.
    >...././
    ..#B...#
    /.....\.
    ...//..T
    .B...\..
  `),
];
