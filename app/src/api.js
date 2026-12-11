import * as config from './config'
import zmkBehaviors from './zmk/data/zmk-behaviors.json'
import zmkKeycodes from './zmk/data/zmk-keycodes.json'

export function healthcheck () {
  if (!config.apiBaseUrl) {
    return Promise.resolve({ ok: true, status: 200 })
  }
  return fetch(`${config.apiBaseUrl}/health`)
}

export function loadBehaviours () {
  if (config.apiBaseUrl && config.enableLocal) {
    return fetch(`${config.apiBaseUrl}/behaviors`).then(response => response.json())
  }
  return Promise.resolve(zmkBehaviors)
}

export function loadKeycodes () {
  if (config.apiBaseUrl && config.enableLocal) {
    return fetch(`${config.apiBaseUrl}/keycodes`).then(response => response.json())
  }
  return Promise.resolve(zmkKeycodes)
}

export function loadKeymap () {
  return fetch(`${config.apiBaseUrl}/keymap`)
    .then(response => response.json())
}

export function loadLayout () {
  return fetch(`${config.apiBaseUrl}/layout`)
    .then(response => response.json())
}
