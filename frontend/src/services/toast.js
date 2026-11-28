// Tiny notification helper: toast('Saved!') from anywhere in the app.
// It dispatches a browser CustomEvent that the <Toaster /> component listens for.
export function toast(message, type = 'success') {
  window.dispatchEvent(new CustomEvent('mq:toast', { detail: { message, type } }))
}
