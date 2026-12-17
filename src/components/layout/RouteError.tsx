import { isRouteErrorResponse, useRouteError } from 'react-router-dom'

// Last-resort screen: never leave the visitor with a blank page.
export function RouteError() {
  const err = useRouteError()
  const chunkFailed = /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError/i.test(String((err as Error)?.message))
  return (
    <div style={{ minHeight: '70vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div className="max-w-md text-center">
        <p className="font-display text-5xl italic text-wine-700">Oh dear.</p>
        <h1 className="mt-4 text-2xl text-ink">
          {chunkFailed ? 'Our site was just updated or your connection dropped.' : isRouteErrorResponse(err) && err.status === 404 ? 'We couldn’t find that page.' : 'Something went wrong on this page.'}
        </h1>
        <p className="mt-3 text-ink-muted">Please reload the page. Your bag is saved on this device.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={() => window.location.reload()} className="h-12 bg-wine-700 px-6 text-sm font-medium text-ivory">Reload</button>
          <a href="/" className="flex h-12 items-center border border-wine-700 px-6 text-sm font-medium text-wine-700">Go home</a>
        </div>
      </div>
    </div>
  )
}
