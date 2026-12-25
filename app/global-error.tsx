"use client";
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="km">
      <body>
        <main>
          <h1>សេវាមិនអាចប្រើបានទេ</h1>
          <p>Service unavailable</p>
          <button onClick={reset}>ព្យាយាមម្តងទៀត · Retry</button>
        </main>
      </body>
    </html>
  );
}
