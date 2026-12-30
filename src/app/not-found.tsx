import Link from "next/link";

// Styled inline because this page's CSS would otherwise be preloaded on every route.
export default function NotFound() {
  return (
    <main style={{ padding: "20svh 1.5rem", maxWidth: "40rem", margin: "0 auto" }}>
      <h1>There’s no page here</h1>
      <p>The link may be old or mistyped.</p>
      <Link href="/" style={{ color: "inherit" }}>
        See all games
      </Link>
    </main>
  );
}
