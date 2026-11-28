// Monkey Quest - client-side event bus (EVENT-DRIVEN PROGRAMMING)
//
// Publish/subscribe ("observer pattern"): the quiz screen *emits* events like
// ANSWER_CORRECT, and independent listeners react - the sound manager plays a chime,
// the monkey jumps, the banana burst animates and the event log records it.
// None of these listeners know about each other, and new ones can be added freely.
//
// Code written with help from Claude (Anthropic AI), referenced as required by the CIS046-3 brief.

class EventBus {
  constructor() {
    this.listeners = new Map() // eventType -> Set of handler functions
    this.history = [] // last 60 events, newest first (shown in the Event Log panel)
    this.counter = 0
  }

  /** Subscribe to an event. Use '*' to hear every event. Returns an unsubscribe function. */
  on(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set())
    this.listeners.get(type).add(handler)
    return () => this.off(type, handler)
  }

  off(type, handler) {
    this.listeners.get(type)?.delete(handler)
  }

  /** Publish an event to every subscriber. */
  emit(type, payload = {}) {
    const event = { id: ++this.counter, type, payload, time: new Date() }
    if (type !== 'TIMER_TICK') this.history = [event, ...this.history].slice(0, 60)
    for (const handler of this.listeners.get(type) ?? []) handler(payload, event)
    for (const handler of this.listeners.get('*') ?? []) handler(payload, event)
    return event
  }
}

export const gameBus = new EventBus()
