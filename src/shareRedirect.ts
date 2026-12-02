// Android „Teilen“ → die installierte App wird mit ?title=…&text=…&url=… geöffnet (Web Share Target).
// Das muss vor dem Anlegen des Routers passieren, darum ein eigenes Modul, das zuerst importiert wird.
const params = new URLSearchParams(window.location.search)
if (params.has('text') || params.has('url') || params.has('title')) {
  window.history.replaceState(null, '', `${window.location.pathname}#/teilen?${params.toString()}`)
}
