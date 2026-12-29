// The one place events travel. detail always has {x,y,s} plus extras.
export const bus = new EventTarget();
export const emit = (type, detail) => bus.dispatchEvent(new CustomEvent(type, { detail }));
