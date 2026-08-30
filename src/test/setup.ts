import 'fake-indexeddb/auto'

// jsdom doesn't implement window.confirm; default to "confirmed" so delete-flow
// tests exercise the real code path. Override with vi.spyOn in a specific test
// to assert the cancel path.
window.confirm = () => true
